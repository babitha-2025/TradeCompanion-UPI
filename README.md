# GPay · TradeCompanion UPI & Merchant Intelligence App (Python Flask + SQLite + React)

A full-stack dark-mode mobile UPI payment web application modeled strictly after the clean Google Pay dark UI (`#121212` background, `#1E1E1E` elevated cards, `#1A73E8` primary blue accents, zero profile photos, zero promotional clutter) integrated with the **Python-powered TradeCompanion AI Merchant Intelligence Portal**.

## Full-Stack Architecture
- **Python Backend (`backend/`):**
  - `backend/app.py` — Flask REST API + static server for the compiled dark-mode UI (`http://127.0.0.1:5000`).
  - `backend/database.py` — SQLite database (`backend/tradecompanion.db`) indexing **all 250,000 rows** and **all 365 dates of 2024** from `data/upi_transactions_2024.csv` (plus native `.zip`, `.csv`, `.json` upload).
  - `backend/analytics.py` — Pure Python statistical & financial engine (hourly revenue, inflow vs. outflow, GPay vs. Paytm split, 14-day trends, Z-score hourly dip anomaly detection, real `fraud_flag` & `FAILED` alerts, cash flow advisory, Indian festival playbook, Daily/Weekly reports, and Zero-API-Key "Ask Your Business" assistant).
  - `backend/festivals.py` — Indian cultural/festival & seasonal demand calendar.
- **Frontend (`src/` → compiled to `dist/`):** React + Tailwind CSS + Recharts dark-mode mobile web UI served directly by Python Flask.

## Single Command to Run
```powershell
cd "C:\Users\Babitha M\.gemini\antigravity\scratch\TradeCompanion-UPI"
python backend/app.py
```
Or simply double-click **`run_app.bat`**, then open **`http://127.0.0.1:5000/`** in your browser.
*(Default UPI PIN & Merchant Passcode: `1234` · No API key required)*


## Simplified merchant payment entry
- The merchant manually enters **cash received only**.
- Manual online-payment entry (Google Pay, PhonePe, Paytm, etc.) is disabled.
- Online transactions recorded through the app's User Portal or imported transaction data are displayed in the merchant dashboard.
- Direct live synchronization from external Google Pay/PhonePe/Paytm accounts is not included. That requires a supported bank or payment-provider integration.
- `run_app.bat` installs frontend packages when needed, builds the React UI, and then starts Flask.
