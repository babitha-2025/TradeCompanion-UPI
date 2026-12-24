import sys
import sqlite3
from pathlib import Path

import pytest
import io
import zipfile

# Add backend folder to Python import path.
PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"

sys.path.insert(0, str(BACKEND_DIR))

import app as backend_module  # noqa: E402
import database as database_module  # noqa: E402


@pytest.fixture
def client():
    backend_module.app.config.update(
        TESTING=True,
        SECRET_KEY="test-secret-key-for-security-tests",
    )

    with backend_module.app.test_client() as test_client:
        yield test_client


@pytest.fixture
def isolated_database(tmp_path, monkeypatch):
    """Use a temporary SQLite database for security tests."""

    test_db = tmp_path / "test_tradecompanion.db"

    monkeypatch.setattr(
        database_module,
        "DB_PATH",
        str(test_db)
    )

    monkeypatch.setattr(
        backend_module,
        "get_conn",
        database_module.get_conn
    )

    conn = database_module.get_conn()

    try:
        database_module.init_schema(conn)
        database_module.set_meta(conn, "bank_balance", 10000)
        conn.commit()
    finally:
        conn.close()

    yield test_db


def test_health_endpoint(client):
    """Health endpoint should be accessible without login."""

    response = client.get("/api/health")

    assert response.status_code == 200

    data = response.get_json()
    assert data["ok"] is True


def test_csrf_token_generation(client):
    """Application should generate a CSRF token."""

    response = client.get("/api/csrf-token")

    assert response.status_code == 200

    data = response.get_json()

    assert "csrfToken" in data
    assert isinstance(data["csrfToken"], str)
    assert len(data["csrfToken"]) > 20


def test_post_without_csrf_token_is_blocked(client):
    """POST requests without a CSRF token should be rejected."""

    response = client.post("/api/balance")

    assert response.status_code == 403


def test_post_with_invalid_csrf_token_is_blocked(client):
    """POST requests with an invalid CSRF token should be rejected."""

    client.get("/api/csrf-token")

    response = client.post(
        "/api/balance",
        headers={"X-CSRF-Token": "invalid-test-token"},
    )

    assert response.status_code == 403


def test_transactions_require_authentication(client):
    """Transaction list should not be accessible without login."""

    response = client.get("/api/transactions")

    assert response.status_code == 401


def test_merchant_dashboard_requires_authentication(client):
    """Merchant dashboard should require merchant login."""

    response = client.get(
        "/api/merchants/test-merchant/dashboard"
    )

    assert response.status_code == 401


def test_pin_rate_limit_allows_five_attempts(monkeypatch):
    """The first five PIN attempts should be allowed."""

    monkeypatch.setattr(
        backend_module.time,
        "time",
        lambda: 1000
    )

    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row

    try:
        with backend_module.app.test_request_context(
            "/",
            environ_base={"REMOTE_ADDR": "127.0.0.1"}
        ):
            for _ in range(5):
                result = backend_module.check_pin_rate_limit(
                    conn, "test_login"
                )
                assert result == 0
    finally:
        conn.close()


def test_pin_rate_limit_blocks_sixth_attempt(monkeypatch):
    """The sixth PIN attempt should be blocked for 15 minutes."""

    monkeypatch.setattr(
        backend_module.time,
        "time",
        lambda: 1000
    )

    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row

    try:
        with backend_module.app.test_request_context(
            "/",
            environ_base={"REMOTE_ADDR": "127.0.0.1"}
        ):
            for _ in range(5):
                backend_module.check_pin_rate_limit(
                    conn, "test_login"
                )

            result = backend_module.check_pin_rate_limit(
                conn, "test_login"
            )

            assert result == 900
    finally:
        conn.close()


def test_pin_rate_limit_can_be_cleared(monkeypatch):
    """Successful authentication should clear attempt tracking."""

    monkeypatch.setattr(
        backend_module.time,
        "time",
        lambda: 1000
    )

    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row

    try:
        with backend_module.app.test_request_context(
            "/",
            environ_base={"REMOTE_ADDR": "127.0.0.1"}
        ):
            backend_module.check_pin_rate_limit(
                conn, "test_login"
            )

            backend_module.clear_pin_rate_limit(
                conn, "test_login"
            )

            result = backend_module.check_pin_rate_limit(
                conn, "test_login"
            )

            assert result == 0
    finally:
        conn.close()


def test_pin_rate_limit_resets_after_15_minutes(monkeypatch):
    """PIN attempts should reset after the 15-minute window."""

    current_time = [1000]

    monkeypatch.setattr(
        backend_module.time,
        "time",
        lambda: current_time[0]
    )

    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row

    try:
        with backend_module.app.test_request_context(
            "/",
            environ_base={"REMOTE_ADDR": "127.0.0.1"}
        ):
            # Use all five allowed attempts.
            for _ in range(5):
                result = backend_module.check_pin_rate_limit(
                    conn, "test_login"
                )
                assert result == 0

            # Sixth attempt should be blocked.
            result = backend_module.check_pin_rate_limit(
                conn, "test_login"
            )
            assert result == 900

            # Move time forward by 15 minutes.
            current_time[0] += 900

            # Attempts should now be allowed again.
            result = backend_module.check_pin_rate_limit(
                conn, "test_login"
            )
            assert result == 0

    finally:
        conn.close()


def test_customer_list_requires_customer_login(client):
    """Unauthenticated users cannot access customer information."""

    response = client.get("/api/users")

    assert response.status_code == 401


def test_customer_cannot_access_merchant_transactions(client):
    """A customer session cannot access merchant transactions."""

    with client.session_transaction() as session:
        session["role"] = "customer"
        session["user_id"] = "test-customer"

    response = client.get("/api/transactions")

    assert response.status_code == 401


def test_merchant_cannot_access_customer_list(client):
    """A merchant session cannot access customer account information."""

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "test-merchant"

    response = client.get("/api/users")

    assert response.status_code == 401


def test_unauthenticated_user_cannot_delete_merchant(client):
    """An unauthenticated user cannot delete a merchant."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.delete(
        "/api/merchants/test-merchant",
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 401


def test_isolated_database_is_created(isolated_database):
    """Payment tests should use a separate temporary database."""

    assert isolated_database.exists()

    conn = sqlite3.connect(str(isolated_database))

    try:
        balance = conn.execute(
            "SELECT value FROM app_meta WHERE key = ?",
            ("bank_balance",)
        ).fetchone()

        assert balance is not None
        assert float(balance[0].strip('"')) == 10000

    finally:
        conn.close()


def test_customer_payment_requires_login(client, isolated_database):
    """Customer payments should require customer authentication."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "user_portal",
            "customerPin": "123456",
            "merchantId": "test-merchant",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 401


def test_customer_payment_rejects_wrong_pin(client, isolated_database):
    """Customer payment should reject an incorrect six-digit PIN."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    # Register a test customer.
    registration = client.post(
        "/api/users/register",
        json={
            "fullName": "Security Test Customer",
            "phone": "9999999999",
            "upiId": "securitytest@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert registration.status_code == 200

    # Registration clears the previous CSRF token.
    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]


    # Try making a payment with the wrong PIN.
    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "user_portal",
            "customerPin": "654321",
            "merchantId": "test-merchant",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 401


def test_customer_payment_succeeds_with_correct_pin(
    client,
    isolated_database
):
    """A customer with a correct PIN can make a payment."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    # Register a test customer.
    registration = client.post(
        "/api/users/register",
        json={
            "fullName": "Payment Test Customer",
            "phone": "8888888888",
            "upiId": "paymenttest@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert registration.status_code == 200

    # Create a merchant in the temporary database.
    conn = database_module.get_conn()

    try:
        conn.execute(
            """
            INSERT INTO merchants (
                id,
                business_name,
                category,
                upi_id,
                created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "test-merchant",
                "Test Merchant",
                "Retail",
                "testmerchant@okaxis",
                "2026-12-19T10:00:00",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    # Registration clears the previous CSRF token.
    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    # Make payment using the correct customer PIN.
    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "user_portal",
            "customerPin": "123456",
            "merchantId": "test-merchant",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 200

    data = response.get_json()

    assert data["bankBalance"] == 10100
    assert data["transaction"]["amount"] == 100


def test_customer_payment_rejects_zero_amount(
    client,
    isolated_database
):
    """A customer payment with zero amount should be rejected."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    registration = client.post(
        "/api/users/register",
        json={
            "fullName": "Zero Amount Customer",
            "phone": "7777777777",
            "upiId": "zeroamount@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert registration.status_code == 200

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/transactions",
        json={
            "amount": 0,
            "sourceOrigin": "user_portal",
            "customerPin": "123456",
            "merchantId": "test-merchant",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Invalid amount"


def test_customer_payment_rejects_negative_amount(
    client,
    isolated_database
):
    """A negative customer payment amount should be rejected."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    registration = client.post(
        "/api/users/register",
        json={
            "fullName": "Negative Amount Customer",
            "phone": "7777777778",
            "upiId": "negativeamount@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert registration.status_code == 200

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/transactions",
        json={
            "amount": -100,
            "sourceOrigin": "user_portal",
            "customerPin": "123456",
            "merchantId": "test-merchant",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Invalid amount"


def test_unauthenticated_user_cannot_create_merchant_transaction(
    client,
    isolated_database
):
    """Unauthenticated users cannot create merchant transactions."""

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "live",
            "direction": "received",
            "counterparty": "Test Customer",
            "upiId": "customer@okaxis",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 401


def test_customer_cannot_create_merchant_transaction(
    client,
    isolated_database
):
    """A customer cannot create a merchant-side transaction."""

    with client.session_transaction() as session:
        session["role"] = "customer"
        session["user_id"] = "test-customer"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "live",
            "direction": "received",
            "counterparty": "Test Customer",
            "upiId": "customer@okaxis",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 401


def test_merchant_cannot_access_another_merchants_transactions(
    client,
    isolated_database
):
    """A merchant must only see their own transactions."""

    conn = database_module.get_conn()

    try:
        for merchant_id, business_name, upi_id in [
            ("merchant-A", "Merchant A", "merchantA@okaxis"),
            ("merchant-B", "Merchant B", "merchantB@okaxis"),
        ]:
            conn.execute(
                """
                INSERT INTO merchants (
                    id, business_name, category, upi_id, created_at
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    merchant_id,
                    business_name,
                    "Retail",
                    upi_id,
                    "2026-12-19T10:00:00",
                ),
            )

        conn.commit()
    finally:
        conn.close()

    # Get a CSRF token.
    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    # Create a transaction for Merchant A.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    response_a = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "live",
            "direction": "received",
            "counterparty": "Customer A",
            "upiId": "customerA@okaxis",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response_a.status_code == 200

    # Create a transaction for Merchant B.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-B"

    response_b = client.post(
        "/api/transactions",
        json={
            "amount": 200,
            "sourceOrigin": "live",
            "direction": "received",
            "counterparty": "Customer B",
            "upiId": "customerB@okaxis",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response_b.status_code == 200

    # Log in again as Merchant A.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    # Try requesting Merchant B's transactions.
    response = client.get(
        "/api/transactions?merchantId=merchant-B"
    )

    assert response.status_code == 200

    transactions = response.get_json()["transactions"]

    assert len(transactions) == 1
    assert transactions[0]["merchantId"] == "merchant-A"
    assert transactions[0]["counterparty"] == "Customer A"


def test_merchant_transaction_uses_logged_in_merchant_id(
    client,
    isolated_database
):
    """A merchant transaction must use the logged-in merchant ID."""

    # Create two merchants in the isolated database.
    conn = database_module.get_conn()

    try:
        for merchant_id, business_name, upi_id in [
            ("merchant-A", "Merchant A", "merchantA@okaxis"),
            ("merchant-B", "Merchant B", "merchantB@okaxis"),
        ]:
            conn.execute(
                """
                INSERT INTO merchants (
                    id,
                    business_name,
                    category,
                    upi_id,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    merchant_id,
                    business_name,
                    "Retail",
                    upi_id,
                    "2026-12-19T10:00:00",
                ),
            )

        conn.commit()
    finally:
        conn.close()

    # Log in as Merchant A.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    # Attempt to send a transaction with Merchant B's ID.
    response = client.post(
        "/api/transactions",
        json={
            "amount": 100,
            "sourceOrigin": "live",
            "direction": "received",
            "merchantId": "merchant-B",
            "counterparty": "Test Customer",
            "upiId": "customer@okaxis",
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 200

    data = response.get_json()

    assert data["transaction"]["merchantId"] == "merchant-A"


def test_merchant_cannot_delete_another_merchants_chat_and_audit_logs(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        for merchant_id, business_name, upi_id in [
            ("merchant-A", "Merchant A", "merchantA@okaxis"),
            ("merchant-B", "Merchant B", "merchantB@okaxis"),
        ]:
            conn.execute(
                """
                INSERT INTO merchants (
                    id, business_name, category, upi_id, created_at
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    merchant_id,
                    business_name,
                    "Retail",
                    upi_id,
                    "2026-12-19T10:00:00",
                ),
            )

        for chat_id, merchant_id in [
            ("chat-A", "merchant-A"),
            ("chat-B", "merchant-B"),
        ]:
            conn.execute(
                """
                INSERT INTO chat_messages (
                    id, merchant_id, role, text, language, mode, timestamp
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    chat_id,
                    merchant_id,
                    "user",
                    "Private chat",
                    "en",
                    "user",
                    "2026-12-19T10:00:00",
                ),
            )

        for audit_id, merchant_id in [
            ("audit-A", "merchant-A"),
            ("audit-B", "merchant-B"),
        ]:
            conn.execute(
                """
                INSERT INTO agent_audit_logs (
                    id, proposal_id, merchant_id, title, type,
                    decision, execution_note, timestamp
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    audit_id,
                    "proposal-" + merchant_id,
                    merchant_id,
                    "Test audit",
                    "report",
                    "rejected",
                    "Test note",
                    "2026-12-19T10:00:00",
                ),
            )

        conn.commit()

    finally:
        conn.close()

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/dataset/clear",
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 200

    conn = database_module.get_conn()

    try:
        remaining_chat = conn.execute(
            "SELECT COUNT(*) FROM chat_messages WHERE merchant_id = ?",
            ("merchant-B",),
        ).fetchone()[0]

        remaining_audit = conn.execute(
            "SELECT COUNT(*) FROM agent_audit_logs WHERE merchant_id = ?",
            ("merchant-B",),
        ).fetchone()[0]

    finally:
        conn.close()

    assert remaining_chat == 1
    assert remaining_audit == 1


def test_agent_decision_rejects_invalid_decision(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        conn.execute(
            """
            INSERT INTO merchants (
                id, business_name, category, upi_id, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "merchant-A",
                "Merchant A",
                "Retail",
                "merchantA@okaxis",
                "2026-12-19T10:00:00",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/agent/decision",
        json={
            "decision": "invalid_decision",
            "proposal": {
                "id": "proposal-test",
                "title": "Test proposal",
                "type": "report",
                "payload": {},
            },
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 400


def test_agent_payout_rejects_negative_amount(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        conn.execute(
            """
            INSERT INTO merchants (
                id, business_name, category, upi_id, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "merchant-A",
                "Merchant A",
                "Retail",
                "merchantA@okaxis",
                "2026-12-19T10:00:00",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/agent/decision",
        json={
            "decision": "approved",
            "proposal": {
                "id": "proposal-negative",
                "title": "Negative payout test",
                "type": "payout",
                "payload": {
                    "amount": -500,
                    "vendorName": "Test Supplier",
                },
            },
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 400


def test_agent_payout_rejects_zero_amount(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        conn.execute(
            """
            INSERT INTO merchants (
                id, business_name, category, upi_id, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "merchant-A",
                "Merchant A",
                "Retail",
                "merchantA@okaxis",
                "2026-12-19T10:00:00",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token_response = client.get("/api/csrf-token")
    csrf_token = token_response.get_json()["csrfToken"]

    response = client.post(
        "/api/agent/decision",
        json={
            "decision": "approved",
            "proposal": {
                "id": "proposal-zero",
                "title": "Zero payout test",
                "type": "payout",
                "payload": {
                    "amount": 0,
                    "vendorName": "Test Supplier",
                },
            },
        },
        headers={"X-CSRF-Token": csrf_token},
    )

    assert response.status_code == 400


def test_agent_payout_rejects_insufficient_balance(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        conn.execute(
            """
            INSERT INTO merchants (
                id, business_name, category, upi_id, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "merchant-A",
                "Merchant A",
                "Retail",
                "merchantA@okaxis",
                "2026-12-19T10:00:00",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/agent/decision",
        json={
            "decision": "approved",
            "proposal": {
                "id": "proposal-high",
                "title": "High payout test",
                "type": "payout",
                "payload": {
                    "amount": 20000,
                    "vendorName": "Test Supplier",
                },
            },
        },
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_merchant_balance_rejects_negative_value(
    client,
    isolated_database
):
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/merchant-A/balance",
        json={"initialFloat": -500},
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_merchant_balance_rejects_text_value(
    client,
    isolated_database
):
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/merchant-A/balance",
        json={"initialFloat": "hello"},
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_merchant_balance_rejects_infinite_value(
    client,
    isolated_database
):
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/merchant-A/balance",
        json={"initialFloat": float("inf")},
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_merchant_balance_rejects_nan_value(
    client,
    isolated_database
):
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/merchant-A/balance",
        json={"initialFloat": float("nan")},
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_merchant_cannot_update_another_merchants_balance(
    client,
    isolated_database
):
    conn = database_module.get_conn()

    try:
        for merchant_id, business_name, upi_id in [
            ("merchant-A", "Merchant A", "merchantA@okaxis"),
            ("merchant-B", "Merchant B", "merchantB@okaxis"),
        ]:
            conn.execute(
                """
                INSERT INTO merchants (
                    id, business_name, category, upi_id, created_at
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    merchant_id,
                    business_name,
                    "Retail",
                    upi_id,
                    "2026-12-19T10:00:00",
                ),
            )

        conn.commit()
    finally:
        conn.close()

    # Log in as Merchant A.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    # Attempt to update Merchant B's balance.
    response = client.post(
        "/api/merchants/merchant-B/balance",
        json={"initialFloat": 5000},
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 403


def test_customer_registration_rejects_duplicate_pin(
    client,
    isolated_database
):
    # Register the first customer.
    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    first_response = client.post(
        "/api/users/register",
        json={
            "fullName": "Customer One",
            "phone": "9876543210",
            "upiId": "customerone@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": token},
    )

    assert first_response.status_code == 200

    # Get a fresh CSRF token after registration.
    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    # Try registering another customer with the same PIN.
    second_response = client.post(
        "/api/users/register",
        json={
            "fullName": "Customer Two",
            "phone": "9876543211",
            "upiId": "customertwo@okaxis",
            "pin": "123456",
        },
        headers={"X-CSRF-Token": token},
    )

    assert second_response.status_code == 409


@pytest.mark.parametrize(
    "pin",
    [
        "1234",
        "12345",
        "1234567",
        "abcdef",
        "",
    ]
)
def test_customer_registration_rejects_invalid_pin(
    client,
    isolated_database,
    pin
):
    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/users/register",
        json={
            "fullName": "Test Customer",
            "phone": "9876543210",
            "upiId": "testcustomer@okaxis",
            "pin": pin,
        },
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


@pytest.mark.parametrize(
    "passcode",
    [
        "1234",
        "12345",
        "1234567",
        "abcdef",
        "",
    ]
)
def test_merchant_registration_rejects_invalid_pin(
    client,
    isolated_database,
    passcode
):
    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/register",
        json={
            "businessName": "Test Merchant",
            "category": "Retail",
            "upiId": "testmerchant@okaxis",
            "passcode": passcode,
        },
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 400


def test_session_cookie_has_security_flags(client):
    response = client.get("/api/csrf-token")

    assert response.status_code == 200

    cookie = response.headers.get("Set-Cookie", "")

    assert "HttpOnly" in cookie
    assert "SameSite=Lax" in cookie


def test_session_lifetime_is_eight_hours():
    assert backend_module.app.permanent_session_lifetime.total_seconds() == 28800


def test_merchant_logout_clears_session(client):
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/merchants/logout",
        headers={"X-CSRF-Token": token}
    )

    assert response.status_code == 200

    with client.session_transaction() as session:
        assert "role" not in session
        assert "merchant_id" not in session


def test_customer_logout_clears_session(client):
    with client.session_transaction() as session:
        session["role"] = "customer"
        session["customer_id"] = "customer-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    response = client.post(
        "/api/users/logout",
        headers={"X-CSRF-Token": token}
    )

    assert response.status_code == 200

    with client.session_transaction() as session:
        assert "role" not in session
        assert "customer_id" not in session


def test_unauthenticated_user_cannot_logout(client):
    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    merchant_response = client.post(
        "/api/merchants/logout",
        headers={"X-CSRF-Token": token}
    )

    customer_response = client.post(
        "/api/users/logout",
        headers={"X-CSRF-Token": token}
    )

    assert merchant_response.status_code == 401
    assert customer_response.status_code == 401


def test_customer_pin_is_stored_as_hash():
    pin = "123456"

    pin_hash, salt = backend_module._hash_customer_pin(pin)

    assert pin_hash != pin
    assert len(salt) == 32
    assert len(pin_hash) == 64
    assert backend_module._verify_customer_pin(pin, pin_hash, salt)
    assert not backend_module._verify_customer_pin("654321", pin_hash, salt)


def test_merchant_pin_is_stored_as_hash():
    pin = "123456"

    pin_hash, salt = backend_module._hash_merchant_pin(pin)

    assert pin_hash != pin
    assert len(salt) == 32
    assert len(pin_hash) == 64
    assert backend_module._verify_merchant_pin(pin, pin_hash, salt)
    assert not backend_module._verify_merchant_pin("654321", pin_hash, salt)


def test_same_pin_generates_different_hashes():
    pin = "123456"

    hash1, salt1 = backend_module._hash_customer_pin(pin)
    hash2, salt2 = backend_module._hash_customer_pin(pin)

    assert salt1 != salt2
    assert hash1 != hash2


def test_same_merchant_pin_generates_different_hashes():
    pin = "123456"

    hash1, salt1 = backend_module._hash_merchant_pin(pin)
    hash2, salt2 = backend_module._hash_merchant_pin(pin)

    assert salt1 != salt2
    assert hash1 != hash2


def test_customer_pin_verification_rejects_missing_hash_or_salt():
    assert backend_module._verify_customer_pin("123456", "", "abcd") is False
    assert backend_module._verify_customer_pin("123456", "somehash", "") is False
    assert backend_module._verify_customer_pin("123456", "somehash", None) is False


def test_merchant_pin_verification_rejects_missing_hash_or_salt():
    assert backend_module._verify_merchant_pin("123456", "", "abcd") is False
    assert backend_module._verify_merchant_pin("123456", "somehash", "") is False
    assert backend_module._verify_merchant_pin("123456", "somehash", None) is False


def test_customer_pin_verification_rejects_wrong_pin():
    pin_hash, salt = backend_module._hash_customer_pin("123456")

    assert backend_module._verify_customer_pin(
        "654321", pin_hash, salt
    ) is False


def test_cors_allows_approved_frontend_origin(client):
    response = client.get(
        "/api/health",
        headers={"Origin": "http://localhost:5173"}
    )

    assert response.headers.get(
        "Access-Control-Allow-Origin"
    ) == "http://localhost:5173"


def test_cors_blocks_unapproved_frontend_origin(client):
    response = client.get(
        "/api/health",
        headers={"Origin": "http://malicious-site.com"}
    )

    assert response.headers.get(
        "Access-Control-Allow-Origin"
    ) is None


def test_upload_rejects_unsupported_file_type():
    """Only ZIP, CSV and JSON files should be accepted."""

    upload = database_module.ingest_uploaded_file

    from werkzeug.datastructures import FileStorage

    file = FileStorage(
        stream=io.BytesIO(b"test data"),
        filename="malicious.exe",
    )

    with pytest.raises(ValueError, match="Only ZIP, CSV and JSON"):
        upload(file)


def test_upload_rejects_empty_file():
    """Empty uploads should be rejected."""

    from werkzeug.datastructures import FileStorage

    file = FileStorage(
        stream=io.BytesIO(b""),
        filename="empty.csv",
    )

    with pytest.raises(ValueError, match="empty"):
        database_module.ingest_uploaded_file(file)


def test_upload_rejects_file_over_50_mb():
    """Uploads larger than 50 MB should be rejected."""

    from werkzeug.datastructures import FileStorage

    oversized_data = b"A" * (
        database_module.MAX_UPLOAD_BYTES + 1
    )

    file = FileStorage(
        stream=io.BytesIO(oversized_data),
        filename="large.csv",
    )

    with pytest.raises(ValueError, match="50 MB"):
        database_module.ingest_uploaded_file(file)


def test_upload_rejects_invalid_zip():
    """Corrupted ZIP files should be rejected."""

    from werkzeug.datastructures import FileStorage

    file = FileStorage(
        stream=io.BytesIO(b"This is not a ZIP file"),
        filename="invalid.zip",
    )

    with pytest.raises(ValueError, match="Invalid or corrupted ZIP"):
        database_module.ingest_uploaded_file(file)


def test_upload_rejects_zip_with_no_csv_or_json():
    """ZIP files without supported files should be rejected."""

    from werkzeug.datastructures import FileStorage

    zip_buffer = io.BytesIO()

    with zipfile.ZipFile(zip_buffer, "w") as archive:
        archive.writestr("readme.txt", "Not a dataset")

    zip_buffer.seek(0)

    file = FileStorage(
        stream=zip_buffer,
        filename="dataset.zip",
    )

    with pytest.raises(ValueError, match="No CSV or JSON"):
        database_module.ingest_uploaded_file(file)


def test_merchant_cannot_delete_another_merchants_dataset_transactions(
    client,
    isolated_database
):
    """Clearing one merchant's dataset must not delete another's."""

    conn = database_module.get_conn()

    try:
        # Create two merchants.
        for merchant_id, business_name, upi_id in [
            ("merchant-A", "Merchant A", "merchantA@okaxis"),
            ("merchant-B", "Merchant B", "merchantB@okaxis"),
        ]:
            conn.execute(
                """
                INSERT INTO merchants (
                    id, business_name, category, upi_id,
                    created_at, from_dataset
                )
                VALUES (?, ?, ?, ?, ?, 1)
                """,
                (
                    merchant_id,
                    business_name,
                    "Retail",
                    upi_id,
                    "2026-12-19T10:00:00",
                ),
            )

        # Create one dataset transaction for each merchant.
        for transaction_id, merchant_id in [
            ("dataset-A", "merchant-A"),
            ("dataset-B", "merchant-B"),
        ]:
            conn.execute(
                """
                INSERT INTO transactions (
                    id,
                    merchant_id,
                    amount,
                    direction,
                    payment_app,
                    source_origin,
                    timestamp,
                    date_key,
                    hour
                )
                VALUES (?, ?, ?, 'received', 'Google Pay',
                        'dataset', ?, ?, ?)
                """,
                (
                    transaction_id,
                    merchant_id,
                    100,
                    "2026-12-19T10:00:00",
                    "2026-12-19",
                    10,
                ),
            )

        conn.commit()

    finally:
        conn.close()

    # Log in as Merchant A.
    with client.session_transaction() as session:
        session["role"] = "merchant"
        session["merchant_id"] = "merchant-A"

    token = client.get("/api/csrf-token").get_json()["csrfToken"]

    # Clear Merchant A's dataset.
    response = client.post(
        "/api/dataset/clear",
        headers={"X-CSRF-Token": token},
    )

    assert response.status_code == 200

    conn = database_module.get_conn()

    try:
        # Merchant B's transaction must still exist.
        remaining = conn.execute(
            """
            SELECT COUNT(*)
            FROM transactions
            WHERE id = 'dataset-B'
            """
        ).fetchone()[0]

        assert remaining == 1

        # Merchant B's account must still exist.
        merchant = conn.execute(
            "SELECT COUNT(*) FROM merchants WHERE id = 'merchant-B'"
        ).fetchone()[0]

        assert merchant == 1

    finally:
        conn.close()
