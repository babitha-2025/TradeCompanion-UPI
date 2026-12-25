
from datetime import datetime
from zoneinfo import ZoneInfo

from app import (
    app,
    ensure_database_initialized,
    migrate_merchant_pin_storage,
    get_conn,
    get_all_merchants_full_year_stats,
)

from database import get_meta, set_meta


def migrate_customer_payment_timestamps():
    """Safely rebuild customer payment timestamps in IST."""

    conn = get_conn()

    try:
        migration_key = "customer_payment_ist_migration_v1"

        if get_meta(conn, migration_key, False):
            print("[TradeCompanion] IST timestamp migration already completed.")
            return

        rows = conn.execute(
            """
            SELECT id
            FROM transactions
            WHERE source_origin = 'user_portal'
            """
        ).fetchall()

        # Validate every ID before changing any records.
        prepared = []
        invalid = 0

        for row in rows:
            try:
                parts = str(row["id"]).split("-")

                if len(parts) < 3 or not parts[1].isdigit():
                    raise ValueError("Invalid payment ID")

                payment_time = datetime.fromtimestamp(
                    int(parts[1]) / 1000,
                    ZoneInfo("Asia/Kolkata"),
                )

                prepared.append((row["id"], payment_time))

            except (ValueError, OverflowError, OSError, TypeError):
                invalid += 1

        # Skip the entire migration if any ID is invalid.
        if invalid:
            print(
                f"[TradeCompanion] IST migration skipped: "
                f"{invalid} invalid customer payment IDs. "
                "No records changed."
            )
            return

        for txn_id, payment_time in prepared:
            conn.execute(
                """
                UPDATE transactions
                SET timestamp = ?, date_key = ?, hour = ?
                WHERE id = ? AND source_origin = 'user_portal'
                """,
                (
                    payment_time.isoformat(timespec="seconds"),
                    payment_time.strftime("%Y-%m-%d"),
                    payment_time.hour,
                    txn_id,
                ),
            )

        set_meta(conn, migration_key, True)
        conn.commit()

        print(
            f"[TradeCompanion] IST migration completed: "
            f"{len(prepared)} customer payments updated."
        )

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()

# Initialize database and security migration.
ensure_database_initialized()
migrate_merchant_pin_storage()

# Correct historical customer payment timestamps once.
migrate_customer_payment_timestamps()

# Warm up analytics cache.
connection = get_conn()

try:
    get_all_merchants_full_year_stats(connection)
finally:
    connection.close()

print("[TradeCompanion] Production backend initialized.")
