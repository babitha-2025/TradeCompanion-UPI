
"""
TradeCompanion UPI — Python Flask Backend + Static React App Server
Runs on http://127.0.0.1:5000
"""

import csv
import io
import time
import math
import json
import os
import random
import hashlib
import hmac
import re
import secrets

from datetime import datetime
from zoneinfo import ZoneInfo

from flask import (
    Flask, jsonify, request, send_from_directory,
    Response, session
)

from database import (
    DEFAULT_CSV_PATH,
    PROJECT_ROOT,
    ensure_database_initialized,
    get_conn,
    get_meta,
    ingest_uploaded_file,
    ingest_upi_csv_stream,
    set_meta,
    slugify,
)

from analytics import (
    compute_merchant_dashboard,
    generate_summary_report,
    get_all_merchants_full_year_stats,
    get_merchant_full_year_stats,
    invalidate_analytics_cache,
)

from ai_assistant import (
    build_welcome_message,
    generate_bilingual_reply,
    load_env_gemini_key,
)

from tts_engine import synthesize_mp3


DIST_DIR = os.path.join(PROJECT_ROOT, "dist")

app = Flask(
    __name__,
    static_folder=DIST_DIR,
    static_url_path=""
)
# ============================================================
# SESSION SECURITY
# ============================================================

app.secret_key = os.environ.get(
    "TRADECOMPANION_SECRET_KEY"
) or secrets.token_hex(32)

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=(
        os.environ.get("TRADECOMPANION_HTTPS", "false").lower() == "true"
    ),
    PERMANENT_SESSION_LIFETIME=60 * 60 * 8,
)


@app.before_request
def make_authenticated_sessions_permanent():
    if session.get("role") in ("merchant", "customer"):
        session.permanent = True


@app.before_request
def protect_api_from_csrf():
    # Only check requests that can change data.
    if (
        request.path.startswith("/api/")
        and request.path != "/api/tts"
        and request.method not in ("GET", "HEAD", "OPTIONS")
    ):
        session_token = session.get("csrf_token")
        request_token = request.headers.get("X-CSRF-Token", "")

        if (
            not session_token
            or not request_token
            or not hmac.compare_digest(session_token, request_token)
        ):
            return jsonify({
                "error": "CSRF validation failed. Please refresh and try again."
            }), 403


def require_merchant_session(merchant_id=None):
    if session.get("role") != "merchant":
        return jsonify({"error": "Please log in as a merchant."}), 401

    if merchant_id and session.get("merchant_id") != merchant_id:
        return jsonify({"error": "You cannot access another merchant's account."}), 403

    return None


def require_customer_session():
    if session.get("role") != "customer":
        return jsonify({"error": "Please log in as a customer."}), 401

    return None


# ============================================================
# PIN LOGIN BRUTE-FORCE PROTECTION
# ============================================================


def check_pin_rate_limit(conn, endpoint):
    """
    Allow up to 5 PIN attempts per IP within 15 minutes.
    Further attempts are temporarily blocked.
    """

    now = int(time.time())
    ip_address = request.remote_addr or "unknown"
    attempt_key = f"{endpoint}:{ip_address}"

    conn.execute("""
        CREATE TABLE IF NOT EXISTS pin_login_attempts (
            attempt_key TEXT PRIMARY KEY,
            attempts INTEGER NOT NULL DEFAULT 0,
            window_start INTEGER NOT NULL,
            blocked_until INTEGER NOT NULL DEFAULT 0
        )
    """)

    row = conn.execute(
        """
        SELECT attempts, window_start, blocked_until
        FROM pin_login_attempts
        WHERE attempt_key = ?
        """,
        (attempt_key,)
    ).fetchone()

    if row and row["blocked_until"] > now:
        return row["blocked_until"] - now

    if not row or now - row["window_start"] >= 900:
        conn.execute(
            """
            INSERT OR REPLACE INTO pin_login_attempts
            (attempt_key, attempts, window_start, blocked_until)
            VALUES (?, 1, ?, 0)
            """,
            (attempt_key, now)
        )
        conn.commit()
        return 0

    if row["attempts"] >= 5:
        blocked_until = now + 900

        conn.execute(
            """
            UPDATE pin_login_attempts
            SET blocked_until = ?
            WHERE attempt_key = ?
            """,
            (blocked_until, attempt_key)
        )
        conn.commit()

        return 900

    conn.execute(
        """
        UPDATE pin_login_attempts
        SET attempts = attempts + 1
        WHERE attempt_key = ?
        """,
        (attempt_key,)
    )

    conn.commit()
    return 0


def clear_pin_rate_limit(conn, endpoint):
    """Reset failed-attempt tracking after successful authentication."""

    ip_address = request.remote_addr or "unknown"
    attempt_key = f"{endpoint}:{ip_address}"

    conn.execute(
        "DELETE FROM pin_login_attempts WHERE attempt_key = ?",
        (attempt_key,)
    )
    conn.commit()


# ============================================================
# CUSTOMER PIN SECURITY
# ============================================================


def _hash_customer_pin(pin: str, salt: str = None):
    """Hash a customer PIN using PBKDF2-HMAC-SHA256."""

    salt = salt or secrets.token_hex(16)

    digest = hashlib.pbkdf2_hmac(
        "sha256",
        pin.encode("utf-8"),
        bytes.fromhex(salt),
        200000,
    ).hex()

    return digest, salt


def _verify_customer_pin(pin: str, stored_hash: str, salt: str) -> bool:

    if not stored_hash or not salt:
        return False

    calculated_hash, _ = _hash_customer_pin(pin, salt)

    return hmac.compare_digest(calculated_hash, stored_hash)


def _customer_pin_is_unique(conn, pin: str, exclude_user_id=None) -> bool:
    """Check uniqueness across migrated and legacy customer accounts."""

    rows = conn.execute(
        """
        SELECT id, pin, pin_hash, pin_salt
        FROM users
        """
    ).fetchall()

    for row in rows:

        if exclude_user_id and row["id"] == exclude_user_id:
            continue

        if row["pin_hash"] and row["pin_salt"]:

            if _verify_customer_pin(
                pin,
                row["pin_hash"],
                row["pin_salt"]
            ):
                return False

        legacy_pin = str(row["pin"] or "").strip()

        if re.fullmatch(r"\d{6}", legacy_pin) and legacy_pin == pin:
            return False

    return True


# ============================================================
# MERCHANT PIN SECURITY
# ============================================================


def _hash_merchant_pin(pin, salt=None):
    """Securely hash a merchant PIN using PBKDF2."""

    salt = salt or secrets.token_hex(16)

    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        pin.encode("utf-8"),
        bytes.fromhex(salt),
        200000
    ).hex()

    return hashed, salt


def _verify_merchant_pin(pin, stored_hash, salt):
    """Verify a merchant PIN."""

    if not stored_hash or not salt:
        return False

    calculated_hash, _ = _hash_merchant_pin(
        pin,
        salt
    )

    return hmac.compare_digest(
        calculated_hash,
        stored_hash
    )


def _merchant_pin_is_unique(
    conn,
    pin,
    exclude_merchant_id=None
):
    """Check whether another merchant uses this PIN."""

    rows = conn.execute(
        """
        SELECT id, passcode, passcode_hash, passcode_salt
        FROM merchants
        """
    ).fetchall()

    for row in rows:

        if (
            exclude_merchant_id
            and row["id"] == exclude_merchant_id
        ):
            continue

        stored_hash = row["passcode_hash"]
        salt = row["passcode_salt"]

        if stored_hash and salt:
            if _verify_merchant_pin(
                pin,
                stored_hash,
                salt
            ):
                return False

        else:
            # Support old accounts during migration.
            old_pin = str(row["passcode"] or "").strip()

            if old_pin and hmac.compare_digest(pin, old_pin):
                return False

    return True


def migrate_merchant_pin_storage():

    conn = get_conn()

    try:
        columns = {
            row["name"]
            for row in conn.execute(
                "PRAGMA table_info(merchants)"
            ).fetchall()
        }

        if "passcode_hash" not in columns:
            conn.execute(
                "ALTER TABLE merchants ADD COLUMN passcode_hash TEXT"
            )

        if "passcode_salt" not in columns:
            conn.execute(
                "ALTER TABLE merchants ADD COLUMN passcode_salt TEXT"
            )

        # Migrate old plaintext PINs to hashes.
        rows = conn.execute(
            """
            SELECT id, passcode
            FROM merchants
            WHERE passcode IS NOT NULL
              AND passcode != ''
            """
        ).fetchall()

        for row in rows:

            pin = str(row["passcode"]).strip()

            if not re.fullmatch(r"\d{6}", pin):
                continue

            pin_hash, salt = _hash_merchant_pin(pin)

            conn.execute(
                """
                UPDATE merchants
                SET passcode_hash = ?,
                    passcode_salt = ?,
                    passcode = ''
                WHERE id = ?
                """,
                (pin_hash, salt, row["id"])
            )

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

# ============================================================
# CORS
# ============================================================


@app.after_request
def add_cors_headers(resp):
    allowed_origins = {
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    }

    origin = request.headers.get("Origin")

    if origin in allowed_origins:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        resp.headers["Vary"] = "Origin"

        resp.headers["Access-Control-Allow-Headers"] = (
            "Content-Type, Authorization, X-CSRF-Token"
        )

        resp.headers["Access-Control-Allow-Methods"] = (
            "GET, POST, PUT, DELETE, OPTIONS"
        )

    return resp


# ============================================================
# SERIALIZATION
# ============================================================


def _serialize_merchant(conn, row, precomputed_stats=None) -> dict:

    mid = row["id"]

    stats = (
        precomputed_stats.get(mid)
        if precomputed_stats is not None
        else get_merchant_full_year_stats(conn, mid)
    )

    if stats is None:
        stats = get_merchant_full_year_stats(conn, mid)

    return {
        "id": mid,
        "businessName": row["business_name"],
        "category": row["category"],
        "upiId": row["upi_id"],
        "dailyTarget": float(row["daily_target"] or 0),
        "initialFloat": float(row["initial_float"] or 0),
        "fromDataset": bool(row["from_dataset"]),
        "fullYearStats": stats,
    }


def _serialize_txn(row) -> dict:

    return {
        "id": row["id"],
        "merchantId": row["merchant_id"],
        "counterparty": row["counterparty"],
        "upiId": row["upi_id"],
        "amount": float(row["amount"]),
        "direction": row["direction"],
        "paymentApp": row["payment_app"],
        "upiRef": row["upi_ref"],
        "timestamp": row["timestamp"],
        "note": row["note"],
        "category": row["category"],
        "txnType": row["txn_type"],
        "status": row["status"],
        "fraudFlag": bool(row["fraud_flag"]),
        "senderState": row["sender_state"],
        "senderBank": row["sender_bank"],
        "receiverBank": row["receiver_bank"],
        "sourceOrigin": row["source_origin"],
    }


@app.route("/api/csrf-token", methods=["GET"])
def api_csrf_token():
    if not session.get("csrf_token"):
        session["csrf_token"] = secrets.token_urlsafe(32)

    return jsonify({
        "csrfToken": session["csrf_token"]
    })


# ============================================================
# HEALTH CHECK
# ============================================================


@app.route("/api/health", methods=["GET"])
def api_health():

    return jsonify({
        "ok": True,
        "engine": "Python Flask + SQLite"
    })


# ============================================================
# APPLICATION BOOTSTRAP
# ============================================================


@app.route("/api/bootstrap", methods=["GET"])
def api_bootstrap():
    conn = get_conn()

    try:
        role = session.get("role")

        # Public merchant information for the customer payment screen
        public_rows = conn.execute(
            """
            SELECT id, business_name, category, upi_id
            FROM merchants
            ORDER BY from_dataset ASC, created_at DESC
            """
        ).fetchall()

        public_merchants = [
            {
                "id": r["id"],
                "businessName": r["business_name"],
                "category": r["category"],
                "upiId": r["upi_id"],
            }
            for r in public_rows
        ]

        # Default response: no private account information
        response = {
            "bankBalance": 0,
            "datasetMeta": None,
            "merchants": public_merchants,
            "users": [],
            "recentTransactions": [],
            "ledgerTotals": {
                "totalCount": 0,
                "gpayReceived": 0,
                "paytmReceived": 0,
                "totalReceived": 0,
                "totalSent": 0,
            },
            "agentAuditLogs": [],
            "agentDecisions": {},
        }

        # Customer session: return only the logged-in customer's account
        if role == "customer":
            user_id = session.get("user_id")

            user_row = conn.execute(
                "SELECT * FROM users WHERE id = ?",
                (user_id,)
            ).fetchone()

            if user_row:
                response["users"] = [_serialize_user(user_row)]

            else:
                session.clear()

        # Merchant session: return only the logged-in merchant's data
        elif role == "merchant":
            merchant_id = session.get("merchant_id")

            merchant_row = conn.execute(
                "SELECT * FROM merchants WHERE id = ?",
                (merchant_id,)
            ).fetchone()

            if merchant_row:
                stats = get_merchant_full_year_stats(
                    conn, merchant_id
                )

                response["merchants"] = public_merchants

                response["datasetMeta"] = get_meta(
                    conn, "dataset_meta"
                )

                txn_rows = conn.execute(
                    """
                    SELECT *
                    FROM transactions
                    WHERE merchant_id = ?
                    ORDER BY timestamp DESC
                    LIMIT 150
                    """,
                    (merchant_id,)
                ).fetchall()

                response["recentTransactions"] = [
                    _serialize_txn(r) for r in txn_rows
                ]

                response["ledgerTotals"] = {
                    "totalCount": int(stats["totalRows"]),
                    "gpayReceived": round(stats["gpayTotal"], 2),
                    "paytmReceived": round(stats["paytmTotal"], 2),
                    "totalReceived": round(stats["inflowTotal"], 2),
                    "totalSent": round(stats["outflowTotal"], 2),
                }

                log_rows = conn.execute(
                    """
                    SELECT *
                    FROM agent_audit_logs
                    WHERE merchant_id = ?
                    ORDER BY timestamp DESC
                    LIMIT 50
                    """,
                    (merchant_id,)
                ).fetchall()

                audit_logs = [
                    {
                        "id": r["id"],
                        "proposalId": r["proposal_id"],
                        "merchantId": r["merchant_id"],
                        "title": r["title"],
                        "type": r["type"],
                        "decision": r["decision"],
                        "executionNote": r["execution_note"],
                        "timestamp": r["timestamp"],
                    }
                    for r in log_rows
                ]

                response["agentAuditLogs"] = audit_logs

                response["agentDecisions"] = {
                    log["proposalId"]: log["decision"]
                    for log in audit_logs
                    if log["proposalId"]
                }

            else:
                session.clear()

        return jsonify(response)

    finally:
        conn.close()


# ============================================================
# BANK BALANCE
# ============================================================


@app.route("/api/balance", methods=["POST"])
def api_update_balance():
    return jsonify({
        "error": "This balance update endpoint is disabled."
    }), 403

    body = request.get_json(force=True, silent=True) or {}
    val = float(body.get("balance", 0))

    if val < 0:
        return jsonify({"error": "Balance cannot be negative"}), 400

    conn = get_conn()

    try:

        set_meta(conn, "bank_balance", round(val, 2))
        conn.commit()

        return jsonify({
            "ok": True,
            "bankBalance": round(val, 2)
        })

    finally:
        conn.close()


@app.route("/api/merchants/<merchant_id>/balance", methods=["POST"])
def api_update_merchant_balance(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    body = request.get_json(force=True, silent=True) or {}

    raw_val = body.get(
        "initialFloat",
        body.get("balance", 0)
    )

    try:
        if isinstance(raw_val, bool):
            raise ValueError

        val = float(raw_val)

        if not math.isfinite(val) or val < 0:
            raise ValueError

    except (TypeError, ValueError, OverflowError):
        return jsonify({
            "error": "Enter a valid non-negative balance."
        }), 400

    conn = get_conn()

    try:

        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not row:
            return jsonify({
                "error": "Merchant not found"
            }), 404

        conn.execute(
            """
            UPDATE merchants
            SET initial_float = ?
            WHERE id = ?
            """,
            (round(val, 2), merchant_id)
        )

        conn.commit()
        invalidate_analytics_cache()

        updated = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        return jsonify({
            "ok": True,
            "merchant": _serialize_merchant(conn, updated)
        })

    finally:
        conn.close()


# ============================================================
# TRANSACTION HISTORY
# ============================================================


@app.route("/api/transactions", methods=["GET"])
def api_list_transactions():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    # Always use the logged-in merchant's ID.
    # Never trust the merchantId supplied by the browser.
    merchant_id = session.get("merchant_id")

    source = request.args.get("source", "All")
    direction = request.args.get("direction", "All")
    query = (request.args.get("q") or "").strip().lower()

    try:
        limit = min(200, max(10, int(request.args.get("limit", 50))))
        offset = max(0, int(request.args.get("offset", 0)))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid pagination values."}), 400

    where = ["merchant_id = ?"]
    params = [merchant_id]

    if source and source != "All":
        where.append("payment_app = ?")
        params.append(source)

    if direction and direction != "All":
        where.append("direction = ?")
        params.append(direction)

    if query:
        where.append("""
            (
                LOWER(counterparty) LIKE ?
                OR LOWER(upi_id) LIKE ?
                OR LOWER(upi_ref) LIKE ?
                OR LOWER(note) LIKE ?
            )
        """)

        like = f"%{query}%"
        params.extend([like, like, like, like])

    clause = "WHERE " + " AND ".join(where)

    conn = get_conn()

    try:
        agg = conn.execute(
            f"""
            SELECT
                COUNT(*) AS cnt,
                SUM(
                    CASE
                        WHEN status = 'SUCCESS'
                        AND direction = 'received'
                        AND payment_app = 'Google Pay'
                        THEN amount ELSE 0
                    END
                ) AS gpay_rec,
                SUM(
                    CASE
                        WHEN status = 'SUCCESS'
                        AND direction = 'received'
                        AND payment_app = 'Paytm'
                        THEN amount ELSE 0
                    END
                ) AS paytm_rec
            FROM transactions
            {clause}
            """,
            params
        ).fetchone()

        total = int(agg["cnt"] or 0)

        rows = conn.execute(
            f"""
            SELECT *
            FROM transactions
            {clause}
            ORDER BY timestamp DESC
            LIMIT ? OFFSET ?
            """,
            params + [limit, offset]
        ).fetchall()

        return jsonify({
            "total": total,
            "gpayReceived": round(float(agg["gpay_rec"] or 0), 2),
            "paytmReceived": round(float(agg["paytm_rec"] or 0), 2),
            "transactions": [_serialize_txn(r) for r in rows],
        })

    finally:
        conn.close()

# ============================================================
# CREATE TRANSACTION
# ============================================================


@app.route("/api/transactions", methods=["POST"])
def api_create_transaction():

    body = request.get_json(force=True, silent=True) or {}

    source_origin = str(body.get("sourceOrigin") or "live").strip()

    # Check the logged-in account before processing the transaction.
    if source_origin == "user_portal":
        auth_error = require_customer_session()
    else:
        auth_error = require_merchant_session()

    if auth_error:
        return auth_error

    try:
        amount = float(body.get("amount") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400

    if amount <= 0 or amount != amount or amount == float("inf"):
        return jsonify({"error": "Invalid amount"}), 400

    payment_app = str(body.get("paymentApp") or "Google Pay").strip()
    note = str(body.get("note") or "UPI Payment").strip()
    category = str(body.get("category") or "UPI Transfer").strip()

    conn = get_conn()

    try:

        if source_origin == "user_portal":

            # Only allow customer UPI payments through this branch.
            customer_id = session.get("user_id")
            customer_pin = str(body.get("customerPin") or "").strip()

            if not re.fullmatch(r"\d{6}", customer_pin):
                return jsonify({
                    "error": "Enter your valid 6-digit customer PIN."
                }), 400

            customer = conn.execute(
                "SELECT * FROM users WHERE id = ?",
                (customer_id,)
            ).fetchone()

            if not customer:
                return jsonify({
                    "error": "Customer account not found."
                }), 404

            # Check customer payment PIN attempt limit
            retry_after = check_pin_rate_limit(
                conn,
                "customer-payment"
            )

            if retry_after:
                return jsonify({
                    "error": "Too many PIN attempts. Please try again later.",
                    "retryAfter": retry_after
                }), 429

            # Verify customer payment PIN
            if not _verify_customer_pin(
                customer_pin,
                customer["pin_hash"],
                customer["pin_salt"]
            ):
                return jsonify({
                    "error": "Incorrect customer PIN. Payment was not recorded."
                }), 401

            # Reset attempts after successful PIN verification
            clear_pin_rate_limit(
                conn,
                "customer-payment"
            )

            # The customer can choose the merchant recipient.
            merchant_id = str(body.get("merchantId") or "").strip()

            merchant = conn.execute(
                "SELECT id FROM merchants WHERE id = ?",
                (merchant_id,)
            ).fetchone()

            if not merchant:
                return jsonify({
                    "error": "Merchant not found."
                }), 404

            # Customer identity and payment direction come from the database.
            counterparty = customer["full_name"]
            upi_id = customer["upi_id"]
            direction = "received"
            source_origin = "user_portal"

        else:

            # Merchant transactions must belong to the logged-in merchant.
            if source_origin != "live":
                return jsonify({
                    "error": "Invalid transaction source."
                }), 400

            merchant_id = session.get("merchant_id")

            direction = str(body.get("direction") or "sent").strip()

            if direction not in ("sent", "received"):
                return jsonify({
                    "error": "Invalid transaction direction."
                }), 400

            counterparty = str(
                body.get("counterparty") or "UPI Contact"
            ).strip()

            upi_id = str(
                body.get("upiId") or "contact@okaxis"
            ).strip()

            source_origin = "live"

        now = datetime.now(ZoneInfo("Asia/Kolkata"))
        iso_ts = now.isoformat(timespec="seconds")
        date_key = now.strftime("%Y-%m-%d")

        upi_ref = (
            f"{now.strftime('%y%m%d')}"
            f"{random.randint(100000, 999999)}"
        )

        txn_id = (
            f"live-{int(now.timestamp() * 1000)}-"
            f"{random.randint(100, 999)}"
        )

        conn.execute(
            """
            INSERT INTO transactions (
                id, merchant_id, counterparty, upi_id, amount,
                direction, payment_app, upi_ref, timestamp,
                date_key, hour, note, category, txn_type,
                status, fraud_flag, source_origin
            )
            VALUES (
                ?,?,?,?,?,?,?,?,?,?,?,?,?,?,
                'SUCCESS', 0, ?
            )
            """,
            (
                txn_id,
                merchant_id,
                counterparty,
                upi_id,
                amount,
                direction,
                payment_app,
                upi_ref,
                iso_ts,
                date_key,
                now.hour,
                note,
                category,
                "P2M" if direction == "received" else "P2P",
                source_origin,
            )
        )

        cur_bal = float(get_meta(conn, "bank_balance", 0) or 0)

        new_bal = max(
            0.0,
            round(
                cur_bal + (amount if direction == "received" else -amount),
                2
            )
        )

        set_meta(conn, "bank_balance", new_bal)

        conn.commit()
        invalidate_analytics_cache()

        row = conn.execute(
            "SELECT * FROM transactions WHERE id = ?",
            (txn_id,)
        ).fetchone()

        return jsonify({
            "transaction": _serialize_txn(row),
            "bankBalance": new_bal,
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# ============================================================
# MERCHANT REGISTRATION - SIX DIGIT UNIQUE PIN
# ============================================================


@app.route("/api/merchants/register", methods=["POST"])
def api_register_merchant():

    body = request.get_json(force=True, silent=True) or {}

    business_name = str(body.get("businessName") or "").strip()

    if not business_name:
        return jsonify({"error": "Business name is required."}), 400

    passcode = str(body.get("passcode") or "").strip()

    if not re.fullmatch(r"\d{6}", passcode):
        return jsonify({
            "error": "Merchant PIN must contain exactly 6 digits."
        }), 400

    pin_hash, pin_salt = _hash_merchant_pin(passcode)

    category = str(body.get("category") or "General Retail").strip()
    slug = slugify(business_name)
    upi_id = str(body.get("upiId") or f"{slug}@okaxis").strip()

    try:
        daily_target = float(body.get("dailyTarget") or 0)
        initial_float = float(body.get("initialFloat") or 0)

        if (
            not math.isfinite(daily_target)
            or not math.isfinite(initial_float)
            or daily_target < 0
            or initial_float < 0
        ):
            raise ValueError

    except (TypeError, ValueError, OverflowError):
        return jsonify({
            "error": "Enter valid non-negative target and balance values."
        }), 400

    now_iso = datetime.now().isoformat(timespec="seconds")

    mid = (
        f"m-{slug}-"
        f"{int(datetime.now().timestamp())}-"
        f"{random.randint(100, 999)}"
    )


    conn = get_conn()

    try:
        retry_after = check_pin_rate_limit(
            conn,
            "merchant-register"
        )

        if retry_after:
            return jsonify({
                "error": "Too many registration attempts. Please try again later.",
                "retryAfter": retry_after
            }), 429

        conn.execute("BEGIN IMMEDIATE")

        if not _merchant_pin_is_unique(conn, passcode):
            conn.rollback()
            return jsonify({
                "error": "This 6-digit PIN is already used by another merchant."
            }), 409

        existing = conn.execute(
            """
            SELECT id
            FROM merchants
            WHERE LOWER(upi_id) = LOWER(?)
            """,
            (upi_id,)
        ).fetchone()

        if existing:
            conn.rollback()
            return jsonify({
                "error": "This UPI ID is already registered."
            }), 409

        conn.execute(
            """
            INSERT INTO merchants (
                id,
                business_name,
                category,
                upi_id,
                passcode,
                daily_target,
                initial_float,
                created_at,
                from_dataset,
                passcode_hash,
                passcode_salt
            )
            VALUES (?, ?, ?, ?, '', ?, ?, ?, 0, ?, ?)
            """,
            (
                mid,
                business_name,
                category,
                upi_id,
                daily_target,
                initial_float,
                now_iso,
                pin_hash,
                pin_salt
            )
        )

        conn.commit()

        clear_pin_rate_limit(conn, "merchant-register")

        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (mid,)
        ).fetchone()

        session.clear()
        session.permanent = True
        session["role"] = "merchant"
        session["merchant_id"] = mid

        invalidate_analytics_cache()

        return jsonify({
            "ok": True,
            "merchant": _serialize_merchant(conn, row)
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# ============================================================
# MERCHANT LOGIN - SIX DIGIT PIN
# ============================================================


@app.route("/api/merchants/login", methods=["POST"])
def api_login_merchant():

    body = request.get_json(force=True, silent=True) or {}

    mid = body.get("merchantId")
    passcode = str(body.get("passcode") or "").strip()

    if not re.fullmatch(r"\d{6}", passcode):
        return jsonify({
            "ok": False,
            "error": "Enter your valid 6-digit merchant PIN."
        }), 400

    if not mid:
        return jsonify({
            "ok": False,
            "error": "Merchant account ID is required."
        }), 400

    conn = get_conn()

    try:

        # Check PIN login attempt limit
        retry_after = check_pin_rate_limit(
            conn,
            "merchant-login"
        )

        if retry_after:
            return jsonify({
                "ok": False,
                "error": "Too many login attempts. Please try again later.",
                "retryAfter": retry_after
            }), 429

        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (mid,)
        ).fetchone()

        if not row:
            return jsonify({
                "ok": False,
                "error": "Merchant account not found."
            }), 404

        if not _verify_merchant_pin(
            passcode,
            row["passcode_hash"],
            row["passcode_salt"]
        ):
            return jsonify({
                "ok": False,
                "error": "Incorrect 6-digit merchant PIN."
            }), 401

        # Reset attempts after successful login
        clear_pin_rate_limit(conn, "merchant-login")

        session.clear()
        session.permanent = True
        session["role"] = "merchant"
        session["merchant_id"] = mid

        return jsonify({
            "ok": True,
            "merchant": _serialize_merchant(conn, row)
        })

    finally:
        conn.close()

# ============================================================
# CUSTOMER SERIALIZATION
# ============================================================


def _serialize_user(row) -> dict:

    return {
        "id": row["id"],
        "fullName": row["full_name"],
        "phone": row["phone"] or "",
        "upiId": row["upi_id"],
        "preferredApp": row["preferred_app"] or "Google Pay",
        "createdAt": row["created_at"] or "",
    }


# ============================================================
# CUSTOMER LIST
# ============================================================


@app.route("/api/users", methods=["GET"])
def api_list_users():

    auth_error = require_customer_session()
    if auth_error:
        return auth_error

    user_id = session.get("user_id")

    conn = get_conn()

    try:
        row = conn.execute(
            """
            SELECT *
            FROM users
            WHERE id = ?
            """,
            (user_id,)
        ).fetchone()

        if not row:
            session.clear()
            return jsonify({
                "error": "Customer account not found. Please log in again."
            }), 401

        return jsonify({
            "users": [_serialize_user(row)]
        })

    finally:
        conn.close()


# ============================================================
# CUSTOMER REGISTRATION - SIX DIGIT PIN
# ============================================================


@app.route("/api/users/register", methods=["POST"])
def api_register_user():

    body = request.get_json(force=True, silent=True) or {}

    full_name = (body.get("fullName") or "").strip()

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400

    phone = (body.get("phone") or "").strip()
    slug = slugify(full_name)

    upi_id = (
        body.get("upiId")
        or f"{slug}@okaxis"
    ).strip().lower()

    if "@" not in upi_id:
        return jsonify({
            "error": "Enter a valid UPI ID (e.g. name@okaxis)."
        }), 400

    pin = str(body.get("pin") or "").strip()

    if not re.fullmatch(r"\d{6}", pin):
        return jsonify({
            "error": "Customer PIN must contain exactly 6 digits."
        }), 400

    preferred_app = (body.get("preferredApp") or "Google Pay").strip()

    now_iso = datetime.now().isoformat(timespec="seconds")

    uid = (
        f"u-{slug}-"
        f"{int(datetime.now().timestamp())}-"
        f"{random.randint(100, 999)}"
    )

    pin_hash, pin_salt = _hash_customer_pin(pin)

    conn = get_conn()

    try:
        # Lock the database for this registration transaction.
        conn.execute("BEGIN IMMEDIATE")

        existing = conn.execute(
            """
            SELECT id
            FROM users
            WHERE LOWER(upi_id) = ?
            """,
            (upi_id,)
        ).fetchone()

        if existing:
            conn.rollback()
            return jsonify({
                "error": (
                    "A customer account with this UPI ID already exists. "
                    "Please sign in instead."
                )
            }), 409

        if not _customer_pin_is_unique(conn, pin):
            conn.rollback()
            return jsonify({
                "error": (
                    "This 6-digit PIN is already being used. "
                    "Please choose another PIN."
                )
            }), 409

        conn.execute(
            """
            INSERT INTO users (
                id,
                full_name,
                phone,
                upi_id,
                pin,
                preferred_app,
                created_at,
                pin_hash,
                pin_salt
            )
            VALUES (?,?,?,?,?,?,?,?,?)
            """,
            (
                uid,
                full_name,
                phone,
                upi_id,
                "",
                preferred_app,
                now_iso,
                pin_hash,
                pin_salt
            )
        )

        conn.commit()

        row = conn.execute(
            "SELECT * FROM users WHERE id = ?",
            (uid,)
        ).fetchone()

        session.clear()
        session.permanent = True
        session["role"] = "customer"
        session["user_id"] = uid

        return jsonify({
            "ok": True,
            "user": _serialize_user(row)
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# ============================================================
# CUSTOMER LOGIN - SIX DIGIT PIN
# ============================================================


@app.route("/api/users/login", methods=["POST"])
def api_login_user():

    body = request.get_json(force=True, silent=True) or {}
    pin = str(body.get("pin") or "").strip()

    if not re.fullmatch(r"\d{6}", pin):
        return jsonify({
            "ok": False,
            "error": "Enter your valid 6-digit customer PIN."
        }), 400

    conn = get_conn()

    try:

        # Check customer PIN login attempt limit
        retry_after = check_pin_rate_limit(
            conn,
            "customer-login"
        )

        if retry_after:
            return jsonify({
                "ok": False,
                "error": "Too many login attempts. Please try again later.",
                "retryAfter": retry_after
            }), 429

        rows = conn.execute(
            """
            SELECT *
            FROM users
            WHERE pin_hash IS NOT NULL
            AND pin_salt IS NOT NULL
            """
        ).fetchall()

        for row in rows:

            if _verify_customer_pin(
                pin,
                row["pin_hash"],
                row["pin_salt"]
            ):

                # Reset attempts after successful login
                clear_pin_rate_limit(conn, "customer-login")

                session.clear()
                session.permanent = True
                session["role"] = "customer"
                session["user_id"] = row["id"]

                return jsonify({
                    "ok": True,
                    "user": _serialize_user(row)
                })

        return jsonify({
            "ok": False,
            "error": "Incorrect PIN or customer account not found."
        }), 401

    finally:
        conn.close()


# ============================================================
# UPGRADE OLD CUSTOMER PIN
# OLD 4-DIGIT PIN -> NEW 6-DIGIT PIN
# ============================================================


@app.route("/api/users/upgrade-pin", methods=["POST"])
def api_upgrade_user_pin():

    body = request.get_json(force=True, silent=True) or {}

    upi_id = (body.get("upiId") or "").strip().lower()
    legacy_pin = str(body.get("legacyPin") or "").strip()
    new_pin = str(body.get("pin") or "").strip()

    if not upi_id:
        return jsonify({"error": "Enter your existing UPI ID."}), 400

    if not re.fullmatch(r"\d{4}", legacy_pin):
        return jsonify({"error": "Enter your old 4-digit PIN."}), 400

    if not re.fullmatch(r"\d{6}", new_pin):
        return jsonify({
            "error": "New PIN must contain exactly 6 digits."
        }), 400


    conn = get_conn()

    try:
        retry_after = check_pin_rate_limit(
            conn,
            "customer-upgrade"
        )

        if retry_after:
            return jsonify({
                "error": "Too many PIN attempts. Please try again later.",
                "retryAfter": retry_after
            }), 429

        conn.execute("BEGIN IMMEDIATE")

        row = conn.execute(
            """
            SELECT *
            FROM users
            WHERE LOWER(upi_id) = ?
            """,
            (upi_id,)
        ).fetchone()

        if not row:
            return jsonify({"error": "Customer account not found."}), 404

        if row["pin_hash"] and row["pin_salt"]:
            return jsonify({
                "error": "This account already uses a 6-digit PIN. Please log in."
            }), 409

        if str(row["pin"] or "") != legacy_pin:
            return jsonify({"error": "Incorrect old 4-digit PIN."}), 401

        if not _customer_pin_is_unique(
            conn,
            new_pin,
            exclude_user_id=row["id"]
        ):
            return jsonify({
                "error": (
                    "This 6-digit PIN is already being used. "
                    "Choose another PIN."
                )
            }), 409

        pin_hash, pin_salt = _hash_customer_pin(new_pin)

        conn.execute(
            """
            UPDATE users
            SET pin = '',
                pin_hash = ?,
                pin_salt = ?
            WHERE id = ?
            """,
            (pin_hash, pin_salt, row["id"])
        )

        conn.commit()

        # Reset attempts after successful PIN upgrade
        clear_pin_rate_limit(
            conn,
            "customer-upgrade"
        )

        session.clear()
        session["role"] = "customer"
        session["user_id"] = row["id"]
        session.permanent = True

        updated_user = conn.execute(
            "SELECT * FROM users WHERE id = ?",
            (row["id"],)
        ).fetchone()

        return jsonify({
            "ok": True,
            "user": _serialize_user(updated_user)
        })

    finally:
        conn.close()


# ============================================================
# MERCHANT DASHBOARD
# ============================================================


@app.route("/api/merchants/<merchant_id>/dashboard", methods=["GET"])
def api_merchant_dashboard(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    date_param = (request.args.get("date") or "").strip()
    scope_param = (request.args.get("scope") or "all").strip().lower()

    conn = get_conn()

    try:
        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not row:
            return jsonify({"error": "Merchant not found"}), 404

        merchant = _serialize_merchant(conn, row)

        data = compute_merchant_dashboard(
            conn,
            merchant,
            date_param,
            scope=scope_param
        )

        return jsonify(data)

    finally:
        conn.close()


# ============================================================
# MANUAL ENTRY - CASH ONLY
# ============================================================


@app.route("/api/merchants/<merchant_id>/manual-profile", methods=["GET"])
def api_get_manual_profile(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    conn = get_conn()

    try:

        m_row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not m_row:
            return jsonify({"error": "Merchant not found"}), 404

        prof = conn.execute(
            """
            SELECT *
            FROM merchant_business_profiles
            WHERE merchant_id = ?
            """,
            (merchant_id,)
        ).fetchone()

        manual_rows = conn.execute(
            """
            SELECT *
            FROM transactions
            WHERE merchant_id = ?
            AND source_origin = 'manual'
            ORDER BY timestamp DESC
            LIMIT 40
            """,
            (merchant_id,)
        ).fetchall()

        profile_payload = {
            "merchantId": merchant_id,
            "businessName": m_row["business_name"],
            "category": m_row["category"],
            "dailyTarget": float(m_row["daily_target"] or 0),
            "city": prof["city"] if prof else "",
            "staffCount": int(prof["staff_count"] or 0) if prof else 0,
            "monthlyRent": float(prof["monthly_rent"] or 0) if prof else 0,
            "monthlyFixedCosts": float(prof["monthly_fixed_costs"] or 0) if prof else 0,
            "topProducts": prof["top_products"] if prof else "",
            "mainSuppliers": prof["main_suppliers"] if prof else "",
            "peakWindow": prof["peak_window"] if prof else "",
            "slowWindow": prof["slow_window"] if prof else "",
            "businessChallenge": prof["business_challenge"] if prof else "",
            "notes": prof["notes"] if prof else "",
            "updatedAt": prof["updated_at"] if prof else "",
        }

        return jsonify({
            "profile": profile_payload,
            "manualEntries": [_serialize_txn(r) for r in manual_rows],
        })

    finally:
        conn.close()

# ============================================================
# SAVE MANUAL CASH ENTRY
# ============================================================

@app.route(
    "/api/merchants/<merchant_id>/manual-entry",
    methods=["POST"]
)
def api_save_manual_entry(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    body = request.get_json(force=True, silent=True) or {}
    entries = body.get("entries") or []

    if not isinstance(entries, list) or not entries:
        return jsonify({"error": "No cash entries provided."}), 400

    conn = get_conn()

    try:
        merchant_row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not merchant_row:
            return jsonify({"error": "Merchant not found."}), 404

        saved_ids = []

        for entry in entries:

            if not isinstance(entry, dict):
                return jsonify({"error": "Invalid entry."}), 400

            try:
                amount = float(entry.get("amount") or 0)
            except (TypeError, ValueError):
                return jsonify({"error": "Invalid cash amount."}), 400

            if amount <= 0 or not math.isfinite(amount):
                return jsonify({"error": "Invalid cash amount."}), 400

            if entry.get("direction") != "received":
                return jsonify({"error": "Only received cash entries are allowed."}), 400

            date_key = str(entry.get("dateKey") or "").strip()

            try:
                hour = int(entry.get("hour"))
                entry_date = datetime.strptime(date_key, "%Y-%m-%d")
                if hour < 0 or hour > 23:
                    raise ValueError()
                entry_date = entry_date.replace(hour=hour)
            except (ValueError, TypeError):
                return jsonify({"error": "Invalid date or hour."}), 400

            timestamp = entry_date.isoformat(timespec="seconds")

            txn_id = (
                f"manual-{int(datetime.now().timestamp() * 1000)}-"
                f"{random.randint(100, 999)}"
            )

            conn.execute(
                """
                INSERT INTO transactions (
                    id, merchant_id, counterparty, upi_id, amount,
                    direction, payment_app, upi_ref, timestamp,
                    date_key, hour, note, category, txn_type,
                    status, fraud_flag, source_origin
                )
                VALUES (
                    ?,?,?,?,?,?,?,?,?,?,?,?,?,?,
                    'SUCCESS', 0, 'manual'
                )
                """,
                (
                    txn_id,
                    merchant_id,
                    "Cash Sale",
                    "",
                    amount,
                    "received",
                    "Cash",
                    "",
                    timestamp,
                    date_key,
                    hour,
                    "Cash received manually",
                    "Cash Sales",
                    "P2M",
                )
            )

            saved_ids.append(txn_id)

        conn.commit()
        invalidate_analytics_cache()

        merchant = _serialize_merchant(conn, merchant_row)

        dashboard = compute_merchant_dashboard(
            conn,
            merchant,
            "",
            scope="all"
        )

        return jsonify({
            "ok": True,
            "dashboard": dashboard,
            "savedCount": len(saved_ids),
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# ============================================================
# DELETE MANUAL ENTRY
# ============================================================


@app.route(
    "/api/merchants/<merchant_id>/manual-entry/<txn_id>",
    methods=["DELETE"]
)
def api_delete_manual_entry(merchant_id, txn_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    conn = get_conn()

    try:
        conn.execute(
            """
            DELETE FROM transactions
            WHERE id = ?
            AND merchant_id = ?
            AND source_origin = 'manual'
            """,
            (txn_id, merchant_id)
        )

        conn.commit()
        invalidate_analytics_cache()

        return jsonify({"ok": True})

    finally:
        conn.close()


# ============================================================
# MERCHANT REPORT
# ============================================================


@app.route("/api/merchants/<merchant_id>/report", methods=["GET"])
def api_merchant_report(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    period = request.args.get("period", "daily")
    date_param = (request.args.get("date") or "").strip()
    fmt = request.args.get("format", "json")

    conn = get_conn()

    try:

        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not row:
            return jsonify({"error": "Merchant not found"}), 404

        merchant = _serialize_merchant(conn, row)

        if fmt == "csv":

            rows = conn.execute(
                """
                SELECT
                    timestamp,
                    counterparty,
                    upi_id,
                    direction,
                    payment_app,
                    amount,
                    upi_ref,
                    status,
                    fraud_flag,
                    note
                FROM transactions
                WHERE merchant_id = ?
                ORDER BY timestamp DESC
                LIMIT 2000
                """,
                (merchant_id,)
            ).fetchall()

            buf = io.StringIO()
            writer = csv.writer(buf)

            writer.writerow([
                "Timestamp",
                "Counterparty",
                "UPI_ID",
                "Direction",
                "Payment_App",
                "Amount_INR",
                "UPI_Ref",
                "Status",
                "Fraud_Flag",
                "Note",
            ])

            for r in rows:
                writer.writerow([
                    r["timestamp"],
                    r["counterparty"],
                    r["upi_id"],
                    r["direction"],
                    r["payment_app"],
                    r["amount"],
                    r["upi_ref"],
                    r["status"],
                    r["fraud_flag"],
                    r["note"],
                ])

            return Response(
                buf.getvalue(),
                mimetype="text/csv",
                headers={
                    "Content-Disposition": (
                        f"attachment; filename=tradecompanion-{merchant_id}.csv"
                    )
                },
            )

        report = generate_summary_report(
            conn,
            merchant,
            period,
            date_param
        )

        return jsonify(report)

    finally:
        conn.close()


# ============================================================
# AI STATUS
# ============================================================


@app.route("/api/ai/status", methods=["GET"])
def api_ai_status():

    conn = get_conn()

    try:

        key = load_env_gemini_key(PROJECT_ROOT, conn)

        return jsonify({
            "geminiConfigured": bool(key),
            "engine": (
                "Gemini 2.5 Flash (Secure Backend)"
                if key
                else "Python Bilingual SQLite AI"
            ),
        })

    finally:
        conn.close()


# ============================================================
# AI CONFIGURATION
# ============================================================


@app.route("/api/ai/config", methods=["POST"])
def api_ai_config():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    body = request.get_json(force=True, silent=True) or {}
    key = str(body.get("apiKey") or "").strip()

    conn = get_conn()

    try:

        set_meta(conn, "gemini_api_key", key)
        conn.commit()

        configured = bool(
            load_env_gemini_key(PROJECT_ROOT, conn)
        )

        return jsonify({
            "ok": True,
            "geminiConfigured": configured,
            "engine": (
                "Gemini 2.5 Flash (Secure Backend)"
                if configured
                else "Python Bilingual SQLite AI"
            ),
        })

    finally:
        conn.close()


# ============================================================
# TEXT TO SPEECH
# ============================================================


@app.route("/api/tts", methods=["POST"])
def api_tts():

    body = request.get_json(force=True, silent=True) or {}

    text = (body.get("text") or "").strip()
    lang = (body.get("lang") or "en").strip().lower()

    if not text:
        return jsonify({"error": "Text is required"}), 400

    try:

        mp3_bytes = synthesize_mp3(text, lang)

        return Response(
            mp3_bytes,
            mimetype="audio/mpeg",
            headers={"Cache-Control": "no-store"},
        )

    except Exception as exc:

        return jsonify({"error": str(exc)}), 503


# ============================================================
# AI CHAT HISTORY
# ============================================================


@app.route(
    "/api/merchants/<merchant_id>/chat/history",
    methods=["GET"]
)
def api_chat_history(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    conn = get_conn()

    try:

        m_row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not m_row:
            return jsonify({"error": "Merchant not found"}), 404

        req_lang = (
            request.args.get("lang") or "en"
        ).strip().lower()

        welcome_lang = "kn" if req_lang == "kn" else "en"

        rows = conn.execute(
            """
            SELECT *
            FROM chat_messages
            WHERE merchant_id = ?
            ORDER BY timestamp ASC
            LIMIT 100
            """,
            (merchant_id,)
        ).fetchall()

        messages = [
            {
                "id": r["id"],
                "role": r["role"],
                "text": r["text"],
                "language": r["language"],
                "mode": r["mode"],
                "visual": (
                    json.loads(r["visual_json"])
                    if (
                        "visual_json" in r.keys()
                        and r["visual_json"]
                    )
                    else None
                ),
                "timestamp": r["timestamp"],
            }
            for r in rows
        ]

        if not messages:

            welcome_text = build_welcome_message(
                m_row["business_name"],
                welcome_lang
            )

            now_iso = datetime.now().isoformat(timespec="seconds")

            msg_id = (
                f"welcome-{merchant_id}-"
                f"{int(datetime.now().timestamp() * 1000)}"
            )

            conn.execute(
                """
                INSERT INTO chat_messages (
                    id,
                    merchant_id,
                    role,
                    text,
                    language,
                    mode,
                    timestamp
                )
                VALUES (?,?,?,?,?,?,?)
                """,
                (
                    msg_id,
                    merchant_id,
                    "assistant",
                    welcome_text,
                    welcome_lang,
                    "welcome",
                    now_iso
                )
            )

            conn.commit()

            messages = [
                {
                    "id": msg_id,
                    "role": "assistant",
                    "text": welcome_text,
                    "language": welcome_lang,
                    "mode": "welcome",
                    "timestamp": now_iso,
                }
            ]

        elif (
            messages[0].get("mode") == "welcome"
            and messages[0].get("language") != welcome_lang
        ):

            updated_welcome = build_welcome_message(
                m_row["business_name"],
                welcome_lang
            )

            conn.execute(
                """
                UPDATE chat_messages
                SET text = ?,
                    language = ?
                WHERE id = ?
                """,
                (
                    updated_welcome,
                    welcome_lang,
                    messages[0]["id"]
                )
            )

            conn.commit()

            messages[0]["text"] = updated_welcome
            messages[0]["language"] = welcome_lang

        key_active = bool(
            load_env_gemini_key(PROJECT_ROOT, conn)
        )

        return jsonify({
            "messages": messages,
            "geminiConfigured": key_active,
        })

    finally:
        conn.close()


# ============================================================
# CLEAR AI CHAT HISTORY
# ============================================================


@app.route(
    "/api/merchants/<merchant_id>/chat/clear",
    methods=["POST"]
)
def api_chat_clear(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    conn = get_conn()

    try:

        m_row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not m_row:
            return jsonify({"error": "Merchant not found"}), 404

        conn.execute(
            "DELETE FROM chat_messages WHERE merchant_id = ?",
            (merchant_id,)
        )

        body = request.get_json(force=True, silent=True) or {}

        req_lang = (
            body.get("language")
            or request.args.get("lang")
            or "en"
        ).strip().lower()

        welcome_lang = "kn" if req_lang == "kn" else "en"

        welcome_text = build_welcome_message(
            m_row["business_name"],
            welcome_lang
        )

        now_iso = datetime.now().isoformat(timespec="seconds")

        msg_id = (
            f"welcome-{merchant_id}-"
            f"{int(datetime.now().timestamp() * 1000)}"
        )

        conn.execute(
            """
            INSERT INTO chat_messages (
                id,
                merchant_id,
                role,
                text,
                language,
                mode,
                timestamp
            )
            VALUES (?,?,?,?,?,?,?)
            """,
            (
                msg_id,
                merchant_id,
                "assistant",
                welcome_text,
                welcome_lang,
                "welcome",
                now_iso
            )
        )

        conn.commit()

        return jsonify({
            "messages": [
                {
                    "id": msg_id,
                    "role": "assistant",
                    "text": welcome_text,
                    "language": welcome_lang,
                    "mode": "welcome",
                    "timestamp": now_iso,
                }
            ]
        })

    finally:
        conn.close()


# ============================================================
# AI MERCHANT QUESTION
# ============================================================


@app.route(
    "/api/merchants/<merchant_id>/ask",
    methods=["POST"]
)
def api_merchant_ask(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    body = request.get_json(force=True, silent=True) or {}
    question = (body.get("question") or "").strip()

    if not question:
        return jsonify({"error": "Question cannot be empty."}), 400

    date_param = (body.get("date") or "").strip()
    language_pref = (body.get("language") or "auto").strip()

    conn = get_conn()

    try:

        row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not row:
            return jsonify({"error": "Merchant not found"}), 404

        merchant = _serialize_merchant(conn, row)

        hist_rows = conn.execute(
            """
            SELECT role, text
            FROM chat_messages
            WHERE merchant_id = ?
            AND mode != 'welcome'
            ORDER BY timestamp DESC
            LIMIT 12
            """,
            (merchant_id,)
        ).fetchall()

        history = [
            {"role": r["role"], "text": r["text"]}
            for r in reversed(hist_rows)
        ]

        now_user = datetime.now()

        user_id = (
            f"u-{int(now_user.timestamp() * 1000)}-"
            f"{random.randint(100, 999)}"
        )

        user_ts = now_user.isoformat(timespec="seconds")

        conn.execute(
            """
            INSERT INTO chat_messages (
                id,
                merchant_id,
                role,
                text,
                language,
                mode,
                timestamp
            )
            VALUES (?,?,?,?,?,?,?)
            """,
            (
                user_id,
                merchant_id,
                "user",
                question,
                language_pref,
                "user",
                user_ts
            )
        )

        result = generate_bilingual_reply(
            conn=conn,
            project_root=PROJECT_ROOT,
            merchant=merchant,
            question=question,
            history=history,
            selected_date=date_param,
            language_pref=language_pref,
        )

        now_ai = datetime.now()

        ai_id = (
            f"a-{int(now_ai.timestamp() * 1000)}-"
            f"{random.randint(100, 999)}"
        )

        ai_ts = now_ai.isoformat(timespec="seconds")

        visual_payload = result.get("visual")

        visual_str = (
            json.dumps(visual_payload, ensure_ascii=False)
            if visual_payload
            else None
        )

        conn.execute(
            """
            INSERT INTO chat_messages (
                id,
                merchant_id,
                role,
                text,
                language,
                mode,
                visual_json,
                timestamp
            )
            VALUES (?,?,?,?,?,?,?,?)
            """,
            (
                ai_id,
                merchant_id,
                "assistant",
                result["text"],
                result["detectedLanguage"],
                result["mode"],
                visual_str,
                ai_ts
            )
        )

        conn.commit()

        return jsonify({
            "userMessage": {
                "id": user_id,
                "role": "user",
                "text": question,
                "language": result["detectedLanguage"],
                "mode": "user",
                "timestamp": user_ts,
            },
            "assistantMessage": {
                "id": ai_id,
                "role": "assistant",
                "text": result["text"],
                "language": result["detectedLanguage"],
                "mode": result["mode"],
                "visual": visual_payload,
                "timestamp": ai_ts,
            },
            "text": result["text"],
            "mode": result["mode"],
            "detectedLanguage": result["detectedLanguage"],
            "suggestedFollowups": result["suggestedFollowups"],
            "visual": visual_payload,
            "geminiFallbackReason": result.get("geminiFallbackReason"),
        })

    finally:
        conn.close()


# ============================================================
# AI AGENT DECISION
# ============================================================


@app.route("/api/agent/decision", methods=["POST"])
def api_agent_decision():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    body = request.get_json(force=True, silent=True) or {}
    proposal = body.get("proposal") or {}

    if not isinstance(proposal, dict):
        return jsonify({"error": "Invalid proposal data."}), 400

    payload = proposal.get("payload") or {}

    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid proposal payload."}), 400

    decision = body.get("decision", "rejected")

    if decision not in ("approved", "rejected"):
        return jsonify({
            "error": "Invalid decision. Use approved or rejected."
        }), 400

    merchant_id = session.get("merchant_id")
    now = datetime.now()
    now_iso = now.isoformat(timespec="seconds")
    log_id = f"audit-{int(now.timestamp() * 1000)}"
    ptype = proposal.get("type", "report")

    if ptype == "payout" and decision == "approved":
        raw_amount = payload.get("amount")

        try:
            if isinstance(raw_amount, bool):
                raise ValueError

            amt = float(raw_amount)

            if not math.isfinite(amt) or amt <= 0 or amt > 1000000:
                raise ValueError

        except (TypeError, ValueError, OverflowError):
            return jsonify({
                "error": "Invalid payout amount. Enter an amount greater than 0 and not exceeding 1000000."
            }), 400

    if decision == "approved":

        if ptype == "payout":
            note = (
                "Python Agent executed UPI restock "
                f"transfer of ₹{payload.get('amount')} "
                f"to {payload.get('vendorName')} "
                "and recorded in SQLite."
            )

        elif ptype == "marketing":
            note = (
                "Python Agent dispatched "
                f"{payload.get('discount', '10%')} "
                "festival offer to "
                f"{payload.get('channel', 'repeat UPI buyers')}."
            )

        else:
            note = (
                "Python Agent generated & archived "
                "EOD tax and UPI reconciliation report."
            )

    else:
        note = "Proposal dismissed by merchant."

    conn = get_conn()

    try:
        new_bal = float(get_meta(conn, "bank_balance", 0) or 0)

        if decision == "approved" and ptype == "payout":
            conn.execute("BEGIN IMMEDIATE")

            new_bal = float(
                get_meta(conn, "bank_balance", 0) or 0
            )

            if amt > new_bal:
                conn.rollback()
                return jsonify({
                    "error": "Insufficient balance for this payout."
                }), 400

        conn.execute(
            """
            INSERT INTO agent_audit_logs (
                id,
                proposal_id,
                merchant_id,
                title,
                type,
                decision,
                execution_note,
                timestamp
            )
            VALUES (?,?,?,?,?,?,?,?)
            """,
            (
                log_id,
                proposal.get("id"),
                merchant_id,
                proposal.get("title"),
                ptype,
                decision,
                note,
                now_iso
            )
        )

        new_txn = None

        if decision == "approved" and ptype == "payout":

            txn_id = f"agent-{int(now.timestamp() * 1000)}"

            upi_ref = (
                f"{now.strftime('%y%m%d')}"
                f"{random.randint(100000, 999999)}"
            )

            conn.execute(
                """
                INSERT INTO transactions (
                    id,
                    merchant_id,
                    counterparty,
                    upi_id,
                    amount,
                    direction,
                    payment_app,
                    upi_ref,
                    timestamp,
                    date_key,
                    hour,
                    note,
                    category,
                    txn_type,
                    status,
                    fraud_flag,
                    source_origin
                )
                VALUES (
                    ?, ?, ?, ?, ?,
                    'sent',
                    'Google Pay',
                    ?, ?, ?, ?,
                    ?,
                    'Inventory Restock',
                    'P2P',
                    'SUCCESS',
                    0,
                    'agent'
                )
                """,
                (
                    txn_id,
                    merchant_id,
                    payload.get(
                        "vendorName",
                        "Primary Inventory Supplier"
                    ),
                    "supplier@okaxis",
                    amt,
                    upi_ref,
                    now_iso,
                    now.strftime("%Y-%m-%d"),
                    now.hour,
                    f"AI Agent Approved: {proposal.get('title', '')}",
                )
            )

            new_bal = round(new_bal - amt, 2)
            set_meta(conn, "bank_balance", new_bal)

            row = conn.execute(
                "SELECT * FROM transactions WHERE id = ?",
                (txn_id,)
            ).fetchone()

            new_txn = _serialize_txn(row)

        conn.commit()
        invalidate_analytics_cache()

        return jsonify({
            "log": {
                "id": log_id,
                "proposalId": proposal.get("id"),
                "merchantId": merchant_id,
                "title": proposal.get("title"),
                "type": ptype,
                "decision": decision,
                "executionNote": note,
                "timestamp": now_iso,
            },
            "transaction": new_txn,
            "bankBalance": new_bal,
        })

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

# ============================================================
# DATASET MANAGEMENT
# ============================================================


@app.route("/api/dataset/upload", methods=["POST"])
def api_dataset_upload():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    f = request.files["file"]

    # Always use the logged-in merchant's ID.
    target_merchant_id = session.get("merchant_id")

    try:

        meta = ingest_uploaded_file(
            f,
            target_merchant_id=target_merchant_id
        )

        invalidate_analytics_cache()

        return jsonify({
            "ok": True,
            "meta": meta,
            "assignedMerchantId": target_merchant_id,
        })

    except Exception as exc:

        return jsonify({"error": str(exc)}), 400


@app.route("/api/dataset/reload", methods=["POST"])
def api_dataset_reload():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    if not os.path.exists(DEFAULT_CSV_PATH):
        return jsonify({
            "error": "Default CSV file not found on disk."
        }), 404

    conn = get_conn()

    try:

        with open(
            DEFAULT_CSV_PATH,
            "r",
            encoding="utf-8",
            errors="replace"
        ) as f:

            meta = ingest_upi_csv_stream(
                conn,
                f,
                "upi_transactions_2024.csv (archive_(1).zip)",
                target_merchant_id=session.get("merchant_id")
            )

        invalidate_analytics_cache()

        return jsonify({
            "ok": True,
            "meta": meta,
        })

    finally:
        conn.close()


@app.route("/api/dataset/clear", methods=["POST"])
def api_dataset_clear():

    auth_error = require_merchant_session()
    if auth_error:
        return auth_error

    merchant_id = session.get("merchant_id")
    conn = get_conn()

    try:
        # Delete only this merchant's dataset transactions.
        conn.execute(
            """
            DELETE FROM transactions
            WHERE source_origin = 'dataset'
            AND merchant_id = ?
            """,
            (merchant_id,)
        )

        # Clear only this merchant's chat history.
        conn.execute(
            "DELETE FROM chat_messages WHERE merchant_id = ?",
            (merchant_id,)
        )

        # Clear only this merchant's audit logs.
        conn.execute(
            "DELETE FROM agent_audit_logs WHERE merchant_id = ?",
            (merchant_id,)
        )

        conn.commit()
        invalidate_analytics_cache()

        return jsonify({"ok": True})

    finally:
        conn.close()

# ============================================================
# LOGOUT
# ============================================================


@app.route("/api/merchants/logout", methods=["POST"])
def api_merchant_logout():
    if session.get("role") != "merchant":
        return jsonify({"error": "No merchant session found."}), 401

    session.clear()
    return jsonify({"ok": True, "message": "Merchant logged out."})


@app.route("/api/users/logout", methods=["POST"])
def api_user_logout():
    if session.get("role") != "customer":
        return jsonify({"error": "No customer session found."}), 401

    session.clear()
    return jsonify({"ok": True, "message": "Customer logged out."})


# ============================================================
# DELETE MERCHANT
# ============================================================


@app.route("/api/merchants/<merchant_id>", methods=["DELETE"])
def api_delete_merchant(merchant_id):

    auth_error = require_merchant_session(merchant_id)
    if auth_error:
        return auth_error

    conn = get_conn()

    try:
        conn.execute("BEGIN IMMEDIATE")

        merchant = conn.execute(
            "SELECT id FROM merchants WHERE id = ?",
            (merchant_id,)
        ).fetchone()

        if not merchant:
            conn.rollback()
            return jsonify({
                "error": "Merchant not found."
            }), 404

        conn.execute(
            "DELETE FROM transactions WHERE merchant_id = ?",
            (merchant_id,)
        )

        conn.execute(
            "DELETE FROM chat_messages WHERE merchant_id = ?",
            (merchant_id,)
        )

        conn.execute(
            "DELETE FROM agent_audit_logs WHERE merchant_id = ?",
            (merchant_id,)
        )

        conn.execute(
            "DELETE FROM merchant_business_profiles WHERE merchant_id = ?",
            (merchant_id,)
        )

        conn.execute(
            "DELETE FROM merchants WHERE id = ?",
            (merchant_id,)
        )

        conn.commit()
        invalidate_analytics_cache()

        session.clear()

        return jsonify({"ok": True})

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# ============================================================
# SERVE REACT FRONTEND
# ============================================================


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):

    if path.startswith("api/"):
        return jsonify({"error": "API endpoint not found"}), 404

    full_path = os.path.join(DIST_DIR, path)

    if path and os.path.exists(full_path) and os.path.isfile(full_path):
        return send_from_directory(DIST_DIR, path)

    index_path = os.path.join(DIST_DIR, "index.html")

    if os.path.exists(index_path):

        resp = send_from_directory(DIST_DIR, "index.html")

        resp.headers["Cache-Control"] = (
            "no-store, no-cache, must-revalidate, max-age=0"
        )

        return resp

    return jsonify({
        "message": (
            "TradeCompanion Python Flask API is running. "
            "Run 'npm run build' to serve the frontend here, "
            "or open Vite dev server."
        ),
        "apiHealth": "/api/health",
    })


# ============================================================
# START BACKEND
# ============================================================

if __name__ == "__main__":

    ensure_database_initialized()

    # Migrate existing merchant PINs to secure hashes.
    migrate_merchant_pin_storage()

    # Warm up analytics cache at startup.
    _c = get_conn()

    try:
        get_all_merchants_full_year_stats(_c)
    finally:
        _c.close()

    print(
        "[Python Backend] Starting TradeCompanion UPI Server "
        "at http://127.0.0.1:5000"
    )

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False,
        use_reloader=True,
        threaded=True
    )
