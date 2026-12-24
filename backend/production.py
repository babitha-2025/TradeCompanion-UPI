
from app import (
    app,
    ensure_database_initialized,
    migrate_merchant_pin_storage,
    get_conn,
    get_all_merchants_full_year_stats,
)

# Initialize database and security migration.
ensure_database_initialized()
migrate_merchant_pin_storage()

# Warm up analytics cache.
connection = get_conn()

try:
    get_all_merchants_full_year_stats(connection)
finally:
    connection.close()

print("[TradeCompanion] Production backend initialized.")
