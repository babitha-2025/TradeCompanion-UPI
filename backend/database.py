
"""
SQLite Database Layer & User Dataset Ingestion (Python 3.11)
Loads all 250,000 rows from data/upi_transactions_2024.csv into an indexed database.
"""

import csv
import io
import json
import os
import re
import sqlite3
import zipfile
from datetime import datetime

MAX_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_EXTRACTED_BYTES = 200 * 1024 * 1024
MAX_ZIP_FILES = 100


BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)

DB_PATH = os.environ.get(
    "TRADECOMPANION_DB_PATH",
    os.path.join(BACKEND_DIR, "tradecompanion.db")
)

os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
DEFAULT_CSV_PATH = os.path.join(
    PROJECT_ROOT, "data", "upi_transactions_2024.csv"
)

GPAY_PSP_BANKS = {"axis", "icici", "hdfc", "sbi"}
PAYTM_PSP_BANKS = {"yes bank", "indusind", "kotak", "pnb"}


def slugify(text: str) -> str:
    s = re.sub(
        r"[^a-z0-9]+",
        "-",
        str(text or "merchant").lower()
    ).strip("-")

    return s or "merchant"


def resolve_payment_app(raw_val: str) -> str:
    val = str(raw_val or "").strip().lower()

    if not val:
        return "Google Pay"

    if "paytm" in val or "ptm" in val or val in PAYTM_PSP_BANKS:
        return "Paytm"

    if "gpay" in val or "google" in val or val in GPAY_PSP_BANKS:
        return "Google Pay"

    return str(raw_val).strip()


def bank_to_handle(bank: str, payment_app: str) -> str:
    if payment_app == "Paytm":
        return "paytm"

    b = re.sub(r"\s+", "", str(bank or "axis").lower())

    mapping = {
        "axis": "okaxis",
        "icici": "okicici",
        "hdfc": "okhdfcbank",
        "sbi": "oksbi",
    }

    return mapping.get(b, f"ok{b}")


def parse_direction(raw_dir: str, amount_val: float) -> str:
    s = str(raw_dir or "").strip().lower()

    if any(
        k in s
        for k in (
            "bill", "recharge", "out", "debit", "sent",
            "paid", "expense", "payout", "supplier", "vendor"
        )
    ):
        return "sent"

    if any(
        k in s
        for k in (
            "p2m", "p2p", "in", "credit", "recv",
            "receiv", "sale", "revenue"
        )
    ):
        return "received"

    return "sent" if amount_val < 0 else "received"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15)

    conn.row_factory = sqlite3.Row

    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")

    return conn


def init_schema(conn: sqlite3.Connection):
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY,
            value TEXT
        );

        CREATE TABLE IF NOT EXISTS merchants (
            id TEXT PRIMARY KEY,
            business_name TEXT NOT NULL,
            category TEXT NOT NULL,
            upi_id TEXT NOT NULL,
            daily_target REAL DEFAULT 0,
            initial_float REAL DEFAULT 0,
            passcode TEXT DEFAULT '',
            from_dataset INTEGER DEFAULT 0,
            created_at TEXT
        );

        CREATE TABLE IF NOT EXISTS transactions (
            id TEXT PRIMARY KEY,
            merchant_id TEXT,
            counterparty TEXT,
            upi_id TEXT,
            amount REAL NOT NULL,
            direction TEXT NOT NULL,
            payment_app TEXT NOT NULL,
            upi_ref TEXT,
            timestamp TEXT NOT NULL,
            date_key TEXT NOT NULL,
            hour INTEGER NOT NULL,
            note TEXT,
            category TEXT,
            txn_type TEXT,
            status TEXT DEFAULT 'SUCCESS',
            fraud_flag INTEGER DEFAULT 0,
            sender_state TEXT,
            sender_bank TEXT,
            receiver_bank TEXT,
            device_type TEXT,
            network_type TEXT,
            source_origin TEXT DEFAULT 'dataset'
        );

        CREATE TABLE IF NOT EXISTS agent_audit_logs (
            id TEXT PRIMARY KEY,
            proposal_id TEXT,
            merchant_id TEXT,
            title TEXT,
            type TEXT,
            decision TEXT,
            execution_note TEXT,
            timestamp TEXT
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
            id TEXT PRIMARY KEY,
            merchant_id TEXT NOT NULL,
            role TEXT NOT NULL,
            text TEXT NOT NULL,
            language TEXT DEFAULT 'auto',
            mode TEXT DEFAULT 'python-bilingual-ai',
            visual_json TEXT,
            timestamp TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS merchant_business_profiles (
            merchant_id TEXT PRIMARY KEY,
            city TEXT DEFAULT '',
            staff_count INTEGER DEFAULT 0,
            monthly_rent REAL DEFAULT 0,
            monthly_fixed_costs REAL DEFAULT 0,
            top_products TEXT DEFAULT '',
            main_suppliers TEXT DEFAULT '',
            peak_window TEXT DEFAULT '',
            slow_window TEXT DEFAULT '',
            business_challenge TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            full_name TEXT NOT NULL,
            phone TEXT DEFAULT '',
            upi_id TEXT NOT NULL UNIQUE,
            pin TEXT DEFAULT '1234',
            preferred_app TEXT DEFAULT 'Google Pay',
            created_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_txn_merchant_date
        ON transactions(merchant_id, date_key);

        CREATE INDEX IF NOT EXISTS idx_txn_date_desc
        ON transactions(timestamp DESC);

        CREATE INDEX IF NOT EXISTS idx_txn_app
        ON transactions(payment_app);

        CREATE INDEX IF NOT EXISTS idx_txn_origin
        ON transactions(source_origin);

        CREATE INDEX IF NOT EXISTS idx_chat_merchant_ts
        ON chat_messages(merchant_id, timestamp ASC);
        """
    )

    # Migration for existing databases created before visual_json.
    cols = [
        r["name"]
        for r in conn.execute(
            "PRAGMA table_info(chat_messages)"
        ).fetchall()
    ]

    if "visual_json" not in cols:
        conn.execute(
            "ALTER TABLE chat_messages ADD COLUMN visual_json TEXT"
        )

    # Customer PIN security migration.
    # Existing customer records are preserved.
    user_cols = [
        r["name"]
        for r in conn.execute(
            "PRAGMA table_info(users)"
        ).fetchall()
    ]

    if "pin_hash" not in user_cols:
        conn.execute(
            "ALTER TABLE users ADD COLUMN pin_hash TEXT"
        )

    if "pin_salt" not in user_cols:
        conn.execute(
            "ALTER TABLE users ADD COLUMN pin_salt TEXT"
        )

    # Check existing duplicate six-digit merchant PINs.
    duplicate_pins = conn.execute("""
        SELECT passcode, COUNT(*) AS total
        FROM merchants
        WHERE passcode IS NOT NULL
          AND length(passcode) = 6
          AND passcode NOT GLOB '*[^0-9]*'
        GROUP BY passcode
        HAVING COUNT(*) > 1
    """).fetchall()

    # Create a unique index only if existing data allows it.
    if not duplicate_pins:
        conn.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS
            idx_merchants_unique_six_digit_pin
            ON merchants(passcode)
            WHERE passcode IS NOT NULL
              AND length(passcode) = 6
              AND passcode NOT GLOB '*[^0-9]*'
        """)
    else:
        print(
            "[Database Warning] Existing duplicate six-digit "
            "merchant PINs were found. Resolve them before "
            "the unique PIN index can be created."
        )

    conn.commit()


def set_meta(conn: sqlite3.Connection, key: str, value):
    conn.execute(
        """
        INSERT OR REPLACE INTO app_meta (key, value)
        VALUES (?, ?)
        """,
        (key, json.dumps(value)),
    )


def get_meta(conn: sqlite3.Connection, key: str, default=None):
    row = conn.execute(
        "SELECT value FROM app_meta WHERE key = ?",
        (key,)
    ).fetchone()

    if not row:
        return default

    try:
        return json.loads(row["value"])
    except Exception:
        return default


def _parse_timestamp_parts(raw_ts: str, raw_hour: str = ""):
    s = str(raw_ts or "").strip()

    if not s:
        now = datetime.now()

        return (
            now.isoformat(timespec="seconds"),
            now.strftime("%Y-%m-%d"),
            now.hour,
        )

    # Fast path for standard YYYY-MM-DD HH:MM:SS.
    if len(s) >= 19 and s[4] == "-" and s[7] == "-":
        iso = s[:19].replace(" ", "T")
        date_key = s[:10]

        try:
            hr = int(s[11:13])
        except ValueError:
            hr = (
                int(raw_hour)
                if str(raw_hour).isdigit()
                else 12
            )

        return iso, date_key, max(0, min(23, hr))

    formats = (
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d",
        "%d/%m/%Y %H:%M:%S",
        "%d-%m-%Y %H:%M:%S",
        "%d/%m/%Y",
        "%d-%m-%Y",
    )

    for fmt in formats:
        try:
            dt = datetime.strptime(s[:19], fmt)

            if (
                str(raw_hour).isdigit()
                and fmt in (
                    "%Y-%m-%d",
                    "%d/%m/%Y",
                    "%d-%m-%Y",
                )
            ):
                hr = int(raw_hour)
            else:
                hr = dt.hour

            dt = dt.replace(
                hour=max(0, min(23, hr))
            )

            return (
                dt.isoformat(timespec="seconds"),
                dt.strftime("%Y-%m-%d"),
                dt.hour,
            )

        except ValueError:
            continue

    now = datetime.now()

    return (
        now.isoformat(timespec="seconds"),
        now.strftime("%Y-%m-%d"),
        now.hour,
    )


def ingest_upi_csv_stream(
    conn: sqlite3.Connection,
    text_stream,
    file_name: str,
    target_merchant_id: str = None,
    allow_multi_merchant: bool = False
):
    """
    Ingests CSV rows into SQLite.

    When target_merchant_id is provided, uploaded rows are
    attached to that logged-in merchant.
    """

    reader = csv.DictReader(text_stream)

    headers = [
        h.strip()
        for h in (reader.fieldnames or [])
    ]

    lower_map = {
        h.lower(): h
        for h in headers
    }

    def pick(aliases):
        for a in aliases:
            if a in lower_map:
                return lower_map[a]

        for a in aliases:
            for lk, orig in lower_map.items():
                if a in lk:
                    return orig

        return None

    col_id = pick([
        "transaction id",
        "upi_ref",
        "utr",
        "reference_id",
        "txn_id",
        "id",
    ])

    col_ts = pick([
        "timestamp",
        "datetime",
        "created_at",
        "txn_date",
        "date",
    ])

    col_hr = pick([
        "hour_of_day",
        "hour",
        "time",
    ])

    col_type = pick([
        "transaction type",
        "direction",
        "txn_type",
        "type",
        "flow",
    ])

    col_cat = pick([
        "merchant_category",
        "category",
        "business_type",
        "sector",
    ])

    is_default_multi_csv = (
        "upi_transactions_2024" in (file_name or "").lower()
    )

    col_merchant = pick(
        [
            "merchant_name",
            "merchant",
            "business_name",
            "store_name",
            "merchant_category",
        ]
        if is_default_multi_csv
        else [
            "merchant_name",
            "business_name",
            "store_name",
        ]
    )

    col_amt = pick([
        "amount (inr)",
        "amount",
        "txn_amount",
        "total",
        "value",
        "price",
        "amt",
    ])

    col_status = pick([
        "transaction_status",
        "status",
    ])

    col_age = pick(["sender_age_group"])
    col_state = pick(["sender_state", "state"])

    col_sbank = pick([
        "sender_bank",
        "payment_app",
        "payment_source",
        "upi_app",
        "app",
        "source",
    ])

    col_rbank = pick(["receiver_bank"])
    col_dev = pick(["device_type"])
    col_net = pick(["network_type"])

    col_fraud = pick([
        "fraud_flag",
        "is_fraud",
    ])

    col_party = pick([
        "counterparty",
        "customer_name",
        "customer",
        "name",
    ])

    col_upi = pick([
        "upi_id",
        "vpa",
    ])

    col_note = pick([
        "note",
        "description",
        "remarks",
        "item",
    ])

    if not col_amt:
        raise ValueError(
            "Could not find an Amount column in the uploaded CSV."
        )

    # Create a safe fallback merchant name.
    clean_file_store = (
        re.sub(
            r"[_-]+",
            " ",
            os.path.splitext(
                os.path.basename(file_name or "Merchant Store")
            )[0]
        ).strip()
        or "Merchant Store"
    )

    # Normal uploads must belong to an authenticated merchant.
    if not target_merchant_id and not allow_multi_merchant:
        raise ValueError(
            "A valid merchant account is required for this upload."
        )

    target_merchant_row = None

    if target_merchant_id:
        target_merchant_row = conn.execute(
            "SELECT * FROM merchants WHERE id = ?",
            (target_merchant_id,)
        ).fetchone()

        if not target_merchant_row:
            raise ValueError("Merchant account not found.")

    # Replace only the relevant merchant's dataset.
    if target_merchant_row:
        conn.execute(
            """
            DELETE FROM transactions
            WHERE source_origin = 'dataset'
            AND merchant_id = ?
            """,
            (target_merchant_row["id"],)
        )

    elif allow_multi_merchant:
        # Global replacement is reserved for trusted initialization.
        conn.execute(
            """
            DELETE FROM transactions
            WHERE source_origin = 'dataset'
            """
        )

        conn.execute(
            """
            DELETE FROM merchants
            WHERE from_dataset = 1
            """
        )

    batch = []

    merchant_stats = {}

    min_date = "9999-99-99"
    max_date = "0000-00-00"

    total_rows = 0
    total_success = 0
    total_failed = 0
    total_fraud = 0
    total_gpay = 0
    total_paytm = 0

    for idx, row in enumerate(reader, start=1):

        raw_amt = (
            str(row.get(col_amt, ""))
            .replace("₹", "")
            .replace(",", "")
            .strip()
        )

        try:
            num_amt = float(raw_amt)
        except ValueError:
            continue

        amount = abs(num_amt)

        if amount <= 0:
            continue

        total_rows += 1

        txn_id = (
            str(row.get(col_id, "")).strip()
            if col_id
            else f"TXN{idx:010d}"
        )

        if not txn_id:
            txn_id = f"TXN{idx:010d}"

        iso_ts, date_key, hour = _parse_timestamp_parts(
            row.get(col_ts, "") if col_ts else "",
            row.get(col_hr, "") if col_hr else "",
        )

        if date_key < min_date:
            min_date = date_key

        if date_key > max_date:
            max_date = date_key

        txn_type = (
            str(row.get(col_type, "")).strip()
            if col_type
            else "P2M"
        )

        direction = parse_direction(
            txn_type,
            num_amt
        )

        category = (
            str(row.get(col_cat, "")).strip()
            if col_cat
            else "General Retail"
        )

        if not category:
            category = "General Retail"

        if target_merchant_row:
            merchant_id = target_merchant_row["id"]
            business_name = target_merchant_row["business_name"]
            m_slug = slugify(business_name)

        else:
            raw_m = (
                str(row.get(col_merchant, "")).strip()
                if col_merchant
                else clean_file_store
            )

            if not raw_m:
                raw_m = clean_file_store

            m_slug = slugify(raw_m)
            merchant_id = f"m-{m_slug}"

            business_name = (
                raw_m
                if (
                    "merchant" in raw_m.lower()
                    or "store" in raw_m.lower()
                    or "hub" in raw_m.lower()
                )
                else f"{raw_m} Merchant Hub"
            )

        status = (
            str(row.get(col_status, "SUCCESS")).strip().upper()
            if col_status
            else "SUCCESS"
        )

        if not status:
            status = "SUCCESS"

        if status == "SUCCESS":
            total_success += 1
        else:
            total_failed += 1

        fraud_raw = (
            str(row.get(col_fraud, "0")).strip().lower()
            if col_fraud
            else "0"
        )

        fraud_flag = (
            1
            if fraud_raw in ("1", "true", "yes")
            else 0
        )

        if fraud_flag:
            total_fraud += 1

        sender_bank = (
            str(row.get(col_sbank, "")).strip()
            if col_sbank
            else "Google Pay"
        )

        payment_app = resolve_payment_app(sender_bank)

        if payment_app == "Google Pay":
            total_gpay += 1
        elif payment_app == "Paytm":
            total_paytm += 1

        sender_state = (
            str(row.get(col_state, "")).strip()
            if col_state
            else ""
        )

        receiver_bank = (
            str(row.get(col_rbank, "")).strip()
            if col_rbank
            else ""
        )

        sender_age = (
            str(row.get(col_age, "")).strip()
            if col_age
            else ""
        )

        device_type = (
            str(row.get(col_dev, "")).strip()
            if col_dev
            else ""
        )

        network_type = (
            str(row.get(col_net, "")).strip()
            if col_net
            else ""
        )

        if col_party and row.get(col_party):
            counterparty = str(
                row.get(col_party)
            ).strip()

        elif direction == "received":
            age_part = (
                f" ({sender_age})"
                if sender_age
                else ""
            )

            counterparty = (
                f"{sender_state or 'Customer'} · "
                f"{sender_bank or payment_app}{age_part}"
            )

        else:
            counterparty = (
                f"{txn_type} · "
                f"{receiver_bank or sender_bank or 'Biller'}"
                + (
                    f" ({sender_state})"
                    if sender_state
                    else ""
                )
            )

        upi_id = (
            str(row.get(col_upi, "")).strip()
            if (col_upi and row.get(col_upi))
            else (
                f"{slugify(sender_state or counterparty)}."
                f"{slugify(sender_bank or 'upi')}@"
                f"{bank_to_handle(sender_bank, payment_app)}"
            )
        )

        note = (
            str(row.get(col_note, "")).strip()
            if (col_note and row.get(col_note))
            else (
                f"{txn_type} · {category}"
                + (
                    f" · {device_type}/{network_type}"
                    if device_type
                    else ""
                )
            )
        )

        # Accumulate merchant summary statistics.
        st = merchant_stats.get(merchant_id)

        if not st:
            st = {
                "id": merchant_id,
                "business_name": business_name,
                "category": category,
                "upi_id": f"{m_slug}.hub@okaxis",
                "inflow_total": 0.0,
                "days": set(),
                "rows": 0,
            }

            merchant_stats[merchant_id] = st

        st["rows"] += 1
        st["days"].add(date_key)

        if status == "SUCCESS" and direction == "received":
            st["inflow_total"] += amount

        batch.append((
            f"ds-{slugify(merchant_id)}-{idx}-{txn_id}",
            merchant_id,
            counterparty,
            upi_id,
            amount,
            direction,
            payment_app,
            txn_id,
            iso_ts,
            date_key,
            hour,
            note,
            category,
            txn_type,
            status,
            fraud_flag,
            sender_state,
            sender_bank,
            receiver_bank,
            device_type,
            network_type,
            "dataset",
        ))

        if len(batch) >= 10000:
            conn.executemany(
                """
                INSERT OR REPLACE INTO transactions (
                    id, merchant_id, counterparty, upi_id, amount,
                    direction, payment_app, upi_ref, timestamp,
                    date_key, hour, note, category, txn_type,
                    status, fraud_flag, sender_state, sender_bank,
                    receiver_bank, device_type, network_type,
                    source_origin
                )
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                batch,
            )

            batch.clear()

    if batch:
        conn.executemany(
            """
            INSERT OR REPLACE INTO transactions (
                id, merchant_id, counterparty, upi_id, amount,
                direction, payment_app, upi_ref, timestamp,
                date_key, hour, note, category, txn_type,
                status, fraud_flag, sender_state, sender_bank,
                receiver_bank, device_type, network_type,
                source_origin
            )
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            batch,
        )

    now_iso = datetime.now().isoformat(timespec="seconds")

    sorted_merchants = sorted(
        merchant_stats.values(),
        key=lambda m: m["rows"],
        reverse=True,
    )

    if not target_merchant_row:
        for m in sorted_merchants:

            avg_daily = (
                m["inflow_total"]
                / max(1, len(m["days"]))
            )

            daily_target = (
                round((avg_daily * 1.1) / 500) * 500
                if avg_daily > 0
                else 15000
            )

            initial_float = round(avg_daily * 1.5)

            conn.execute(
                """
                INSERT OR REPLACE INTO merchants (
                    id, business_name, category, upi_id,
                    daily_target, initial_float, passcode,
                    from_dataset, created_at
                )
                VALUES (?,?,?,?,?,?,?,1,?)
                """,
                (
                    m["id"],
                    m["business_name"],
                    m["category"],
                    m["upi_id"],
                    daily_target,
                    initial_float,
                    "",
                    now_iso,
                ),
            )

    meta = {
        "fileName": file_name,
        "loadedAt": now_iso,
        "totalRowsInCsv": total_rows,
        "rowCount": total_rows,
        "fullDateRange": (
            f"{min_date} to {max_date}"
            if total_rows
            else ""
        ),
        "windowStart": min_date if total_rows else "",
        "windowEnd": max_date if total_rows else "",
        "merchantCount": len(sorted_merchants),
        "totalSuccess": total_success,
        "totalFailed": total_failed,
        "totalFraud": total_fraud,
        "totalGpayRows": total_gpay,
        "totalPaytmRows": total_paytm,
        "isSample": False,
        "isUserDataset": True,
        "backendEngine": "Python 3.11 + Flask + SQLite",
    }

    set_meta(conn, "dataset_meta", meta)

    # Set initial bank balance if not already set.
    if get_meta(conn, "bank_balance") is None:

        first_float = (
            sorted_merchants[0]["inflow_total"]
            / max(1, len(sorted_merchants[0]["days"]))
            if sorted_merchants
            else 0
        )

        set_meta(
            conn,
            "bank_balance",
            round(first_float, 2)
        )

    conn.commit()

    return meta


def ingest_uploaded_file(
    file_storage,
    target_merchant_id: str = None
):
    """Securely handles ZIP, CSV and JSON uploads."""

    filename = file_storage.filename or "uploaded_dataset.csv"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext not in ("zip", "csv", "json"):
        raise ValueError("Only ZIP, CSV and JSON files are supported.")

    raw_bytes = file_storage.read(MAX_UPLOAD_BYTES + 1)

    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("Upload exceeds the 50 MB limit.")

    if not raw_bytes:
        raise ValueError("Uploaded file is empty.")

    conn = get_conn()

    try:
        init_schema(conn)

        if ext == "zip":
            try:
                with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                    infos = zf.infolist()

                    if len(infos) > MAX_ZIP_FILES:
                        raise ValueError("ZIP contains too many files.")

                    candidates = [
                        info for info in infos
                        if (
                            not info.is_dir()
                            and not info.filename.startswith("__MACOSX/")
                            and info.filename.lower().endswith((".csv", ".json"))
                        )
                    ]

                    if not candidates:
                        raise ValueError("No CSV or JSON files found inside ZIP.")

                    candidates.sort(
                        key=lambda info: info.file_size,
                        reverse=True
                    )

                    chosen = candidates[0]

                    if chosen.file_size > MAX_EXTRACTED_BYTES:
                        raise ValueError("Extracted file exceeds the 200 MB limit.")

                    content_bytes = zf.read(chosen)

                    if len(content_bytes) > MAX_EXTRACTED_BYTES:
                        raise ValueError("Extracted file exceeds the 200 MB limit.")

                    content = content_bytes.decode("utf-8", errors="replace")

                    if chosen.filename.lower().endswith(".json"):
                        return _ingest_json_text(
                            conn, content,
                            f"{filename} → {chosen.filename}",
                            target_merchant_id=target_merchant_id
                        )

                    return ingest_upi_csv_stream(
                        conn, io.StringIO(content),
                        f"{filename} → {chosen.filename}",
                        target_merchant_id=target_merchant_id
                    )

            except zipfile.BadZipFile:
                raise ValueError("Invalid or corrupted ZIP file.")

        text = raw_bytes.decode("utf-8", errors="replace")

        if ext == "json":
            return _ingest_json_text(
                conn, text, filename,
                target_merchant_id=target_merchant_id
            )

        return ingest_upi_csv_stream(
            conn, io.StringIO(text), filename,
            target_merchant_id=target_merchant_id
        )

    finally:
        conn.close()


def _ingest_json_text(
    conn: sqlite3.Connection,
    text: str,
    file_name: str,
    target_merchant_id: str = None
):
    parsed = json.loads(text)

    rows = (
        parsed
        if isinstance(parsed, list)
        else parsed.get("transactions")
        or parsed.get("data")
        or []
    )

    if not rows:
        raise ValueError(
            "JSON dataset contains no transaction rows."
        )

    buf = io.StringIO()

    headers = list(rows[0].keys())

    writer = csv.DictWriter(
        buf,
        fieldnames=headers,
    )

    writer.writeheader()
    writer.writerows(rows)

    buf.seek(0)

    return ingest_upi_csv_stream(
        conn,
        buf,
        file_name,
        target_merchant_id=target_merchant_id,
    )


def ensure_database_initialized():
    """
    Creates SQLite tables and loads the default dataset
    on first startup, if the CSV file exists.
    """

    conn = get_conn()

    try:
        init_schema(conn)

        existing = conn.execute(
            "SELECT COUNT(*) AS cnt FROM transactions"
        ).fetchone()["cnt"]

        if existing == 0 and os.path.exists(DEFAULT_CSV_PATH):

            print(
                "[Python Backend] Indexing 250,000 rows "
                f"from {DEFAULT_CSV_PATH} into SQLite..."
            )

            with open(
                DEFAULT_CSV_PATH,
                "r",
                encoding="utf-8",
                errors="replace",
            ) as f:

                meta = ingest_upi_csv_stream(
                    conn,
                    f,
                    "upi_transactions_2024.csv (archive_(1).zip)",
                    allow_multi_merchant=True,
                )

            print(
                f"[Python Backend] Indexed "
                f"{meta['totalRowsInCsv']:,} rows & "
                f"{meta['merchantCount']} merchants into {DB_PATH}"
            )

    finally:
        conn.close()
