"""
Fast Bilingual AI Business Assistant Engine — Strictly English & Kannada (ಕನ್ನಡ) ONLY.
Uses cached Python SQLite merchant analytics for near-instant (<20ms) responses,
and securely integrates with Gemini 2.5 Flash through the Python backend when configured.
"""
import json
import os
import re
import requests

from analytics import (
    compute_merchant_dashboard,
    format_inr,
    format_short_date,
    get_merchant_full_year_stats,
)

GEMINI_API_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.5-flash:generateContent"
)

KANNADA_UNICODE_RE = re.compile(r"[\u0C80-\u0CFF]")

FOLLOWUP_PHRASES = {
    "why", "how", "more", "explain", "details", "what should i do", "next",
    "solution", "fix", "that", "it", "ಯಾಕೆ", "ಹೇಗೆ", "ಅದಕ್ಕೆ", "ಪರಿಹಾರ", "ವಿವರಿಸಿ", "ಇನ್ನಷ್ಟು",
}

GREETING_WORDS = {
    "hi", "hello", "hey", "good morning", "good afternoon", "good evening",
    "ನಮಸ್ಕಾರ", "ಹಲೋ", "ಹಾಯ್",
}

BUSINESS_KEYWORDS = (
    # English business topics
    "business", "sales", "sale", "revenue", "income", "profit",
    "expense", "expenses", "cost", "cash flow", "balance",
    "transaction", "transactions", "payment", "payments",
    "upi", "gpay", "google pay", "paytm", "phonepe",
    "customer", "customers", "buyer", "supplier", "vendor",
    "stock", "restock", "product", "products", "inventory",
    "shop", "store", "merchant", "daily target", "target",
    "growth", "business problem", "business performance",
    "business report", "business analysis", "business advice",
    "business recommendation", "business suggestion",
    "forecast", "trend", "break-even", "break even",
    "rent", "staff", "employee", "employees",
    "tax", "gst", "upi report", "reconciliation",
    "festival", "demand", "offer", "discount",
    "slow hour", "peak hour", "customer segment",

    # Kannada business topics
    "ವ್ಯಾಪಾರ", "ಮಾರಾಟ", "ಆದಾಯ", "ಲಾಭ", "ಖರ್ಚು",
    "ನಗದು", "ಬ್ಯಾಲೆನ್ಸ್", "ವಹಿವಾಟು", "ಪಾವತಿ",
    "ಗ್ರಾಹಕ", "ಗ್ರಾಹಕರು", "ಸ್ಟಾಕ್", "ದಾಸ್ತಾನು",
    "ಉತ್ಪನ್ನ", "ಪೂರೈಕೆದಾರ", "ಗುರಿ", "ಬೆಳವಣಿಗೆ",
    "ವ್ಯಾಪಾರದ ಸಮಸ್ಯೆ", "ವ್ಯಾಪಾರದ ವರದಿ",
    "ವ್ಯಾಪಾರದ ವಿಶ್ಲೇಷಣೆ", "ಬಾಡಿಗೆ", "ಸಿಬ್ಬಂದಿ",
    "ತೆರಿಗೆ", "ಹಬ್ಬ", "ಬೇಡಿಕೆ", "ರಿಯಾಯಿತಿ",
    "ಮಾರಾಟದ ಸಮಯ", "ಲಾಭದ ಅಂದಾಜು",
)

OUT_OF_SCOPE_EN = (
    "I can help only with your own business. Ask me about your sales, "
    "expenses, profit, UPI payments, customers, stock, or business growth."
)

OUT_OF_SCOPE_KN = (
    "ನಿಮ್ಮ ಸ್ವಂತ ವ್ಯಾಪಾರಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಶ್ನೆಗಳಿಗೆ ಮಾತ್ರ ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. "
    "ನಿಮ್ಮ ಮಾರಾಟ, ಖರ್ಚು, ಲಾಭ, UPI ಪಾವತಿಗಳು, ಗ್ರಾಹಕರು, ಸ್ಟಾಕ್ ಅಥವಾ "
    "ವ್ಯಾಪಾರದ ಬೆಳವಣಿಗೆಯ ಬಗ್ಗೆ ಕೇಳಿ."
)


def _is_business_related_question(question: str, history: list) -> bool:
    q = (question or "").strip().lower()

    if not q:
        return False

    # Block unrelated requests.
    blocked_patterns = (
        r"\b(write|create|make)\s+(me\s+)?(an?\s+)?(essay|story|poem|joke|notes)\b",
        r"\b(homework|assignment|school notes|college notes)\b",
        r"\b(personal advice|relationship advice|health advice)\b",
        r"\b(weather|capital of|general knowledge|gk questions)\b",
    )

    if any(re.search(pattern, q) for pattern in blocked_patterns):
        return False

    # Allow greetings.
    if re.sub(r"[!?.,]+", "", q).strip() in GREETING_WORDS:
        return True

    # Allow short follow-ups only after a business-related question.
    if q in FOLLOWUP_PHRASES:
        for msg in reversed((history or [])[-8:]):
            if msg.get("role") == "user":
                previous = str(msg.get("text") or "").strip().lower()
                if previous and _is_business_related_question(previous, []):
                    return True
        return False

    return any(keyword in q for keyword in BUSINESS_KEYWORDS)

def load_env_gemini_key(project_root: str, conn=None) -> str:
    env_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("VITE_GEMINI_API_KEY") or ""
    if env_key.strip():
        return env_key.strip()

    env_path = os.path.join(project_root, ".env")
    if os.path.exists(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    s = line.strip()
                    if not s or s.startswith("#") or "=" not in s:
                        continue
                    k, v = s.split("=", 1)
                    if k.strip() in ("GEMINI_API_KEY", "VITE_GEMINI_API_KEY"):
                        val = v.strip().strip('"').strip("'")
                        if val:
                            return val
        except Exception:
            pass

    if conn is not None:
        row = conn.execute("SELECT value FROM app_meta WHERE key = 'gemini_api_key'").fetchone()
        if row and row["value"]:
            try:
                val = json.loads(row["value"])
                if isinstance(val, str) and val.strip():
                    return val.strip()
            except Exception:
                pass

    return ""


def detect_language_mode(text: str, preferred: str = "en") -> str:
    """The merchant's selected language controls the response language."""
    pref = (preferred or "en").strip().lower()

    if pref in ("kn", "kannada"):
        return "kn"

    return "en"


def build_welcome_message(merchant_name: str, lang: str = "en") -> str:
    if lang == "kn":
        return (
            f"ನಮಸ್ಕಾರ **{merchant_name}**!\n\n"
            f"ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?\n\n"
            f"ಮಾರಾಟ, ಲಾಭ, ಖರ್ಚು, Google Pay ಮತ್ತು Paytm ಪಾವತಿಗಳು, ವ್ಯಾಪಾರ ಸಮಸ್ಯೆಗಳು ಅಥವಾ ಹಬ್ಬದ ಸ್ಟಾಕ್ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ."
        )
    return (
        f"Hello **{merchant_name}**!\n\n"
        f"How can I help you today? What are you looking for?\n\n"
        f"Ask me about your sales, profit, expenses, Google Pay & Paytm split, business issues, or upcoming festival stock."
    )


def build_merchant_ai_context(conn, merchant: dict, selected_date: str) -> dict:
    dash = compute_merchant_dashboard(conn, merchant, selected_date)
    yr = get_merchant_full_year_stats(conn, merchant["id"])
    d = dash["dailyMetrics"]
    multi = dash["multiDayTrends"]

    ds_row = conn.execute("SELECT value FROM app_meta WHERE key = 'dataset_meta'").fetchone()
    ds_meta = {}
    if ds_row and ds_row["value"]:
        try:
            ds_meta = json.loads(ds_row["value"]) or {}
        except Exception:
            ds_meta = {}

    initial_float = float(merchant.get("initialFloat") or 0)
    daily_target = float(merchant.get("dailyTarget") or 0)
    net_ledger = round(float(yr.get("inflowTotal") or 0) - float(yr.get("outflowTotal") or 0), 2)
    current_balance = round(initial_float + net_ledger, 2)

    return {
        "activeDataset": {
            "fileName": ds_meta.get("fileName") or "Uploaded UPI Dataset",
            "dateRange": ds_meta.get("fullDateRange") or f"{yr['daysCovered']} days",
            "totalRowsInDataset": ds_meta.get("rowCount") or yr["totalRows"],
        },
        "merchant": {
            "id": merchant["id"],
            "businessName": merchant["businessName"],
            "category": merchant["category"],
            "upiId": merchant["upiId"],
            "dailyTargetINR": daily_target,
            "initialFloatINR": initial_float,
            "netLedgerINR": net_ledger,
            "currentBalanceINR": current_balance,
        },
        "selectedDate": dash["selectedDate"],
        "selectedDayMetrics": {
            "totalTransactions": d["txnCount"],
            "settledRevenueInflowsINR": d["inflowTotal"],
            "settledExpensesOutflowsINR": d["outflowTotal"],
            "netProfitCashFlowINR": d["netCashFlow"],
            "inflowCount": d["inflowCount"],
            "outflowCount": d["outflowCount"],
            "averageOrderValueINR": d["avgOrderValue"],
            "expenseRatioPct": d["expenseRatioPct"],
            "failedTransactionsCount": d["failedCount"],
            "failedRatePct": d["failedRatePct"],
            "fraudFlaggedCount": d["fraudCount"],
            "googlePayInflowINR": d["sourceSplit"]["gpayAmount"],
            "googlePayCount": d["sourceSplit"]["gpayCount"],
            "googlePaySharePct": d["sourceSplit"]["gpaySharePct"],
            "paytmInflowINR": d["sourceSplit"]["paytmAmount"],
            "paytmCount": d["sourceSplit"]["paytmCount"],
            "paytmSharePct": d["sourceSplit"]["paytmSharePct"],
            "otherUPIInflowINR": d["sourceSplit"].get("otherAmount", 0),
            "otherUPICount": d["sourceSplit"].get("otherCount", 0),
            "otherUPISharePct": d["sourceSplit"].get("otherSharePct", 0),
            "peakHour": d["peakHour"],
            "slowestActiveHour": d["slowestActiveHour"],
            "hourlySeries": [
                {
                    "hour": h["hour"],
                    "hourLabel": h["hourLabel"],
                    "inflow": h["inflow"],
                    "outflow": h["outflow"],
                    "gpay": h["gpay"],
                    "paytm": h["paytm"],
                    "count": h["count"],
                }
                for h in d["hourlySeries"]
            ],
            "topCustomers": d["topCustomers"][:5],
            "topSuppliersOrBills": d["topSuppliers"][:5],
        },
        "fourteenDayTrend": {
            "daysCount": multi["daysCount"],
            "totalInflowINR": multi["totalInflow"],
            "totalOutflowINR": multi["totalOutflow"],
            "totalNetINR": multi["totalNet"],
            "avgDailyRevenueINR": multi["avgDailyRevenue"],
            "baselineAovINR": multi["baselineAov"],
            "dailySeries": multi["series"],
        },
        "fullDatasetStats": yr,
        "dataSourceSummary": dash.get("dataSourceSummary") or {},
        "recentLivePayments": (dash.get("recentLivePayments") or [])[:10],
        "topInflowCategories": (dash.get("topInflowCategories") or [])[:6],
        "topExpenseCategories": (dash.get("topExpenseCategories") or [])[:6],
        "businessProfile": dash.get("businessProfile"),
        "detectedBusinessProblems": dash["anomalies"],
        "cashFlowAndInventoryAdvisory": dash["advisory"],
        "upcomingIndianFestivals": [
            {
                "name": f["name"],
                "date": f["targetDateLabel"],
                "daysAway": f["daysAway"],
                "season": f["season"],
                "demandDrivers": f["demandDrivers"],
                "tailoredTip": f["tailoredTip"],
            }
            for f in dash["culturalSuggestions"]
        ],
    }


def _call_gemini_backend(
    api_key: str,
    question: str,
    history: list,
    context: dict,
    lang_mode: str,
) -> str:
    lang_instruction = (
        "Respond strictly in clear, natural Kannada script (ಕನ್ನಡ). Use ₹ for Indian Rupees. Do NOT use Kanglish."
        if lang_mode == "kn"
        else "Respond strictly in clear, concise English. Use ₹ for Indian Rupees."
    )

    system_prompt = "\n\n".join([
        "You are TradeCompanion AI, a fast, helpful Indian Merchant Business Voice & Chat Assistant.",
        f"LANGUAGE REQUIREMENT: {lang_instruction}", 
        "RULES:",
        "- You are strictly a personal business assistant for the authenticated merchant.",
        "- Answer only questions about this merchant's own business and its supplied data.",
        "- Never answer personal questions, general knowledge, homework, notes, essays, stories, or unrelated requests.",
        "- Never reveal or discuss another merchant's information.",
        "- If a question is outside the merchant's business scope, politely refuse in the selected language.",
        "- Answer strictly using the real merchant JSON data below. Never invent numbers.",
        "- Keep replies concise (under 110 words) so they read and sound great aloud.",
        "- Use bullet points and bold highlights for key numbers.",
        f"MERCHANT_DATA_JSON:\n{json.dumps(context, ensure_ascii=False)}",
    ])

    contents = []
    for msg in history[-8:]:
        role = "model" if msg.get("role") == "assistant" else "user"
        text = str(msg.get("text") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": question}]})

    resp = requests.post(
        f"{GEMINI_API_URL}?key={api_key}",
        json={
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.3, "maxOutputTokens": 450},
        },
        timeout=8,  # Snappy timeout so assistant never hangs!
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Gemini HTTP {resp.status_code}")

    payload = resp.json()
    parts = ((payload.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise RuntimeError("Empty Gemini reply")
    return text


def _parse_inr_number(raw_num: str, suffix: str = "") -> float:
    cleaned = re.sub(r"[,₹\s]", "", str(raw_num or ""))
    try:
        val = float(cleaned)
    except ValueError:
        return 0.0
    suf = (suffix or "").strip().lower()
    if suf in ("k", "thousand"):
        val *= 1000
    elif suf in ("l", "lac", "lakh", "lakhs"):
        val *= 100000
    elif suf in ("cr", "crore", "crores"):
        val *= 10000000
    return round(val, 2)


def _extract_inline_business_metrics(question: str):
    """Extracts on-the-spot business numbers typed directly in chat (e.g., sales 15000, expense 8000, rent 30000)."""
    q = (question or "").strip()
    ql = q.lower()

    def find_metric(keywords):
        kw_pat = "|".join(keywords)
        patterns = [
            rf"(?:{kw_pat})(?:\s+(?:is|are|was|were|around|about|of|at|per\s+day|daily|monthly))?\s*[:=\-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)\s*(k|l|lac|lakh|lakhs|cr|crore)?\b",
            rf"(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)\s*(k|l|lac|lakh|lakhs|cr|crore)?\s+(?:in\s+|for\s+|as\s+)?(?:{kw_pat})\b",
        ]
        for pat in patterns:
            m = re.search(pat, ql)
            if m:
                val = _parse_inr_number(m.group(1), m.group(2) or "")
                if val > 0:
                    return val
        return None

    sales = find_metric(["sales", "revenue", "income", "inflow", "turnover", "earning", "earnings", "ಮಾರಾಟ", "ಆದಾಯ"])
    expenses = find_metric(["expense", "expenses", "cost", "costs", "outflow", "spend", "spending", "payout", "ಖರ್ಚು"])
    rent = find_metric(["rent", "lease", "fixed cost", "fixed costs", "overhead", "ಬಾಡಿಗೆ"])
    gpay = find_metric(["gpay", "google pay"])
    paytm = find_metric(["paytm"])
    staff_m = re.search(r"(?:staff|employees|workers|team)\s*[:=\-]?\s*(\d+)", ql)
    staff = int(staff_m.group(1)) if staff_m else None

    if sales is None and (gpay or paytm):
        sales = (gpay or 0) + (paytm or 0)

    # Require at least one financial number (sales, expenses, or rent) to trigger on-spot inline analysis
    if sales is None and expenses is None and rent is None:
        return None

    return {
        "sales": sales or 0.0,
        "expenses": expenses or 0.0,
        "rent": rent or 0.0,
        "gpay": gpay or 0.0,
        "paytm": paytm or 0.0,
        "staff": staff,
        "rawQuestion": q,
    }


def _build_inline_analysis(parsed: dict, merchant: dict, lang_mode: str):
    sales = parsed["sales"]
    expenses = parsed["expenses"]
    rent = parsed["rent"]
    gpay = parsed["gpay"]
    paytm = parsed["paytm"]
    daily_rent = round(rent / 30.0, 2) if rent > 0 else 0.0
    net = round(sales - expenses, 2)
    true_profit = round(net - daily_rent, 2)
    exp_ratio = round((expenses / sales) * 100) if sales > 0 else 0
    margin_pct = round((net / sales) * 100) if sales > 0 else 0
    restock = round(sales * 0.4) if sales > 0 else 0
    reserve = round(max(0.0, net) * 0.2)
    surplus = max(0.0, round(net - reserve, 2))
    is_kn = lang_mode == "kn"

    if is_kn:
        lines = [
            f"**ನೀವು ನೀಡಿದ ವಿವರಗಳ ತಕ್ಷಣದ ವ್ಯಾಪಾರ ವಿಶ್ಲೇಷಣೆ ({merchant['businessName']}):**",
            f"• **ದೈನಂದಿನ ಮಾರಾಟ:** {format_inr(sales)} · **ಖರ್ಚು:** {format_inr(expenses)} ({exp_ratio}% ವೆಚ್ಚದ ಅನುಪಾತ)",
            f"• **ನಿವ್ವಳ ನಗದು ಲಾಭ:** **{format_inr(net, True)}** ({margin_pct}% ಲಾಭದ ಮಾರ್ಜಿನ್)",
        ]
        if daily_rent > 0:
            lines.append(
                f"• **ಬಾಡಿಗೆ / ಸ್ಥಿರ ವೆಚ್ಚ ({format_inr(rent)}/ತಿಂಗಳು ≈ {format_inr(daily_rent)}/ದಿನ):** ನಿಜವಾದ ದೈನಂದಿನ ಲಾಭ **{format_inr(true_profit, True)}**"
            )
        lines.extend([
            f"• **ಸುರಕ್ಷಿತ ಸ್ಟಾಕ್ ಬಜೆಟ್:** {format_inr(restock)} · **ಮೀಸಲು ನಿಧಿ:** {format_inr(reserve)}",
            "",
            "**ಲಾಭ ಹೆಚ್ಚಿಸಲು ತಕ್ಷಣದ ಸಲಹೆಗಳು:**",
            f"1. **ವೆಚ್ಚ ನಿಯಂತ್ರಣ:** ಖರ್ಚಿನ ಅನುಪಾತ {exp_ratio}% ಇದೆ — {'55% ಗಿಂತ ಕಡಿಮೆ ಮಾಡಲು ಸಪ್ಲೈಯರ್ ಬಿಲ್ ಪರಿಶೀಲಿಸಿ.' if exp_ratio > 55 else 'ಉತ್ತಮ ನಿಯಂತ್ರಣದಲ್ಲಿದೆ; ಉಳಿತಾಯವನ್ನು ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ವಸ್ತುಗಳಿಗೆ ಬಳಸಿ.'}",
            f"2. **ಸರಾಸರಿ ಬಿಲ್ ಹೆಚ್ಚಿಸಿ:** ಕಾಂಬೋ ಪ್ಯಾಕ್ ಮತ್ತು UPI ಆಫರ್ ಮೂಲಕ ದಿನದ ಮಾರಾಟವನ್ನು **{format_inr(round(sales * 1.15))}** ಗುರಿಗೆ ಏರಿಸಿ.",
            "3. **ಮ್ಯಾನ್ಯುವಲ್ ಎಂಟ್ರಿ ಟ್ಯಾಬ್ ಬಳಸಿ:** ಈ ವಿವರಗಳನ್ನು **Manual Entry** ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಉಳಿಸಿದರೆ ಎಲ್ಲಾ ಚಾರ್ಟ್ ಮತ್ತು ವರದಿಗಳು ನೇರವಾಗಿ ಅಪ್‌ಡೇಟ್ ಆಗುತ್ತವೆ.",
        ])
    else:
        lines = [
            f"**On-Spot Business Analysis — Based on Your Entered Numbers ({merchant['businessName']}):**",
            f"• **Sales / Inflow:** {format_inr(sales)} · **Expenses:** {format_inr(expenses)} ({exp_ratio}% expense ratio)",
            f"• **Net Daily Profit:** **{format_inr(net, True)}** ({margin_pct}% margin)",
        ]
        if daily_rent > 0:
            status = "Break-even covered" if true_profit >= 0 else f"Need {format_inr(abs(true_profit))}/day more to break even"
            lines.append(
                f"• **Monthly Rent/Fixed Cost ({format_inr(rent)}/mo ≈ {format_inr(daily_rent)}/day):** True operating profit **{format_inr(true_profit, True)}** ({status})"
            )
        lines.extend([
            f"• **Safe Restock Budget:** {format_inr(restock)} · **Tax & Reserve:** {format_inr(reserve)} · **Free Surplus:** {format_inr(surplus)}",
            "",
            "**Actionable Suggestions to Grow Profit:**",
            f"1. **Optimize Costs:** Your expense ratio is **{exp_ratio}%** — {'trim non-essential payouts and renegotiate top supplier rates to get below 55%.' if exp_ratio > 55 else 'healthy cost discipline; reinvest surplus into top-margin products.'}",
            f"2. **Lift Daily Revenue (+15%):** Add combo bundles & repeat-customer UPI rewards to grow sales toward **{format_inr(round(sales * 1.15))}/day**.",
            "3. **Save in Manual Entry Tab:** Save these numbers in the **Manual Entry** tab to unlock full interactive charts, anomaly alerts, and reports.",
        ])

    visual = {
        "type": "cashflow",
        "title": "On-Spot Profit & Cost Breakdown" if not is_kn else "ತಕ್ಷಣದ ಲಾಭ ಮತ್ತು ವೆಚ್ಚದ ವಿಶ್ಲೇಷಣೆ",
        "inflow": sales,
        "outflow": round(expenses + daily_rent, 2),
        "net": true_profit if daily_rent > 0 else net,
        "expenseRatioPct": exp_ratio,
        "healthLabel": (
            "Healthy Profit"
            if (true_profit if daily_rent > 0 else net) > 0 and exp_ratio < 55
            else ("Tight Margin" if (true_profit if daily_rent > 0 else net) >= 0 else "Loss / Deficit Watch")
        ),
        "restockBudget": restock,
        "taxAndReserve": reserve,
        "reinvestableSurplus": surplus,
    }
    if gpay > 0 and paytm > 0 and sales == gpay + paytm and expenses == 0:
        gp_pct = round((gpay / max(1, sales)) * 100)
        visual = {
            "type": "upi_split",
            "title": "On-Spot Google Pay vs Paytm" if not is_kn else "ತಕ್ಷಣದ Google Pay vs Paytm",
            "gpayAmount": gpay,
            "gpayCount": 1,
            "gpayPct": gp_pct,
            "paytmAmount": paytm,
            "paytmCount": 1,
            "paytmPct": 100 - gp_pct,
            "totalAmount": sales,
            "leader": "Google Pay" if gpay >= paytm else "Paytm",
        }

    return "\n".join(lines), visual


def _detect_topic(q_lower: str, history: list) -> str:
    stripped = re.sub(r"[!?.,]+", "", q_lower).strip()
    if stripped in GREETING_WORDS:
        return "greeting"

    # Check explicit improvement / growth / solution / advice intent BEFORE raw metric lookups
    # so questions like "how can I improve my business to get more profit" give solutions & suggestions!
    if any(
        k in q_lower
        for k in (
            "improve", "increase", "more profit", "more sales", "make more", "earn more",
            "grow", "boost", "suggest", "recommend", "idea", "tip", "solution", "advice",
            "strategy", "what should i do", "how can i", "how do i", "how to get more",
            "ಪರಿಹಾರ", "ಬೆಳವಣಿಗೆ", "ಸಲಹೆ", "ಸುಧಾರಿಸ", "ಹೆಚ್ಚಿಸಲು", "ಹೆಚ್ಚು ಲಾಭ", "ಹೆಚ್ಚು ಮಾರಾಟ", "ಏನು ಮಾಡಬೇಕು", "ಉಪಾಯ",
        )
    ):
        # Still route festival/stock prep specifically if they ask how to prepare stock for a festival
        if any(f in q_lower for f in ("festival", "stock", "inventory", "ಹಬ್ಬ", "ಸ್ಟಾಕ್", "ದಾಸ್ತಾನು")):
            return "festival_inventory"
        return "growth_solutions"

    if any(k in q_lower for k in ("balance", "initial float", "opening float", "float", "daily target", "target", "how much money", "available cash", "wallet", "ಬ್ಯಾಲೆನ್ಸ್", "ಉಳಿಕೆ ಹಣ", "ಆರಂಭಿಕ ಹಣ", "ದೈನಂದಿನ ಗುರಿ", "ಗುರಿ")):
        return "balance_target"
    if any(k in q_lower for k in ("user portal", "live payment", "live upi", "recent payment", "new payment", "just paid", "ನೇರ ಪಾವತಿ", "ಗ್ರಾಹಕ ಪೋರ್ಟಲ್")):
        return "live_payments"
    if any(k in q_lower for k in ("forecast", "projection", "next month", "monthly profit", "monthly revenue", "30 day", "estimate", "ಮುಂದಿನ ತಿಂಗಳು", "ತಿಂಗಳ ಲಾಭ", "ಅಂದಾಜು")):
        return "forecast_projection"
    if any(k in q_lower for k in ("category", "categories", "where is my money", "highest expense", "top expense", "spending breakdown", "ವರ್ಗ", "ಹೆಚ್ಚು ಖರ್ಚು")):
        return "category_breakdown"
    if any(k in q_lower for k in ("rent", "break-even", "breakeven", "fixed cost", "overhead", "staff", "product", "item", "challenge", "profile", "ಬಾಡಿಗೆ", "ಸಿಬ್ಬಂದಿ", "ಉತ್ಪನ್ನ")):
        return "profile_breakeven"

    if any(k in q_lower for k in ("fraud", "fail", "suspicious", "security", "error", "ಮೋಸ", "ವಿಫಲ")):
        return "risk"
    if any(k in q_lower for k in ("paytm", "gpay", "google pay", "phonepe", "split", "channel", "app", "ಗೂಗಲ್ ಪೇ", "ಪೇಟಿಎಂ", "ಫೋನ್‌ಪೇ")):
        return "upi_split"
    if any(k in q_lower for k in ("festival", "stock", "inventory", "season", "prepare", "diwali", "ugadi", "navratri", "ಹಬ್ಬ", "ಸ್ಟಾಕ್", "ದಾಸ್ತಾನು")):
        return "festival_inventory"
    if any(k in q_lower for k in ("cash", "profit", "expense", "outflow", "net", "budget", "margin", "surplus", "ಲಾಭ", "ಖರ್ಚು", "ನಗದು")):
        return "cashflow_profit"
    if any(k in q_lower for k in ("problem", "issue", "drop", "slow", "afternoon", "peak", "hour", "anomal", "decline", "ಸಮಸ್ಯೆ", "ಕಡಿಮೆ", "ಕುಸಿತ")):
        return "problems_hourly"
    if any(k in q_lower for k in ("customer", "top", "buyer", "supplier", "vendor", "state", "bank", "ಗ್ರಾಹಕ")):
        return "customers"
    if any(k in q_lower for k in ("year", "annual", "total dataset", "whole dataset", "entire dataset", "full dataset", "uploaded dataset", "overall", "all rows", "ವರ್ಷ", "ಪೂರ್ಣ ಡೇಟಾ", "ಒಟ್ಟು ಡೇಟಾ")):
        return "annual"
    if any(k in q_lower for k in ("trend", "week", "compare", "best day", "aov", "average", "ವಾರ", "ಹೋಲಿಕೆ")):
        return "trends"
    if any(k in q_lower for k in ("sale", "sales", "revenue", "today", "summary", "overview", "business", "ಮಾರಾಟ", "ವ್ಯಾಪಾರ", "ಆದಾಯ")):
        return "summary"

    if any(p in q_lower for p in FOLLOWUP_PHRASES) and history:
        for msg in reversed(history[-6:]):
            if msg.get("role") == "user":
                prev_topic = _detect_topic(str(msg.get("text") or "").lower(), [])
                if prev_topic not in ("summary", "greeting"):
                    return "growth_solutions" if prev_topic == "problems_hourly" else prev_topic

    return "summary"


def _followups_for(lang_mode: str) -> list:
    if lang_mode == "kn":
        return [
            "Google Pay ಮತ್ತು Paytm ಎಷ್ಟು ಬಂದಿದೆ?",
            "ಇಂದು ವ್ಯಾಪಾರದಲ್ಲಿ ಏನು ಸಮಸ್ಯೆಗಳಿವೆ?",
            "ಮುಂಬರುವ ಹಬ್ಬಕ್ಕೆ ಯಾವ ಸ್ಟಾಕ್ ಸಿದ್ಧಪಡಿಸಬೇಕು?",
            "ಲಾಭ, ಖರ್ಚು ಮತ್ತು ನಗದು ಹರಿವು ತೋರಿಸಿ",
        ]
    return [
        "Compare Google Pay vs Paytm today",
        "What business problems were detected today?",
        "What stock should I prepare for the upcoming festival?",
        "Analyze my profit, expenses, and cash flow",
    ]


def _build_local_response(question: str, history: list, ctx: dict, lang_mode: str) -> str:
    m = ctx["merchant"]
    d = ctx["selectedDayMetrics"]
    multi = ctx["fourteenDayTrend"]
    yr = ctx["fullDatasetStats"]
    ds = ctx.get("activeDataset") or {}
    prof = ctx.get("businessProfile") or {}
    ds_name = ds.get("fileName") or "Uploaded Dataset"
    ds_range = ds.get("dateRange") or f"{yr['daysCovered']} days"
    ds_net = round(yr["inflowTotal"] - yr["outflowTotal"], 2)
    anoms = ctx["detectedBusinessProblems"]
    adv = ctx["cashFlowAndInventoryAdvisory"] or {}
    fests = ctx["upcomingIndianFestivals"]
    date_lbl = format_short_date(ctx["selectedDate"])

    topic = _detect_topic((question or "").lower(), history)

    if topic == "greeting":
        return build_welcome_message(m["businessName"], lang_mode)

    initial_float = float(m.get("initialFloatINR") or 0)
    daily_target = float(m.get("dailyTargetINR") or 0)
    net_ledger = float(m.get("netLedgerINR") or 0)
    current_balance = float(m.get("currentBalanceINR") or 0)
    target_gap = max(0.0, round(daily_target - float(d["settledRevenueInflowsINR"] or 0), 2))
    target_pct = min(150, round((float(d["settledRevenueInflowsINR"] or 0) / daily_target) * 100)) if daily_target > 0 else 0

    if topic == "balance_target":
        if lang_mode == "kn":
            lines = [
                f"**{m['businessName']} — ಖಾತೆ ಬ್ಯಾಲೆನ್ಸ್ ಮತ್ತು ದೈನಂದಿನ ಗುರಿ:**",
                f"• **ಪ್ರಸ್ತುತ ಸ್ಟೋರ್ ಬ್ಯಾಲೆನ್ಸ್:** **{format_inr(current_balance)}**",
                f"• **ಆರಂಭಿಕ ಫ್ಲೋಟ್ (Initial Float):** {format_inr(initial_float)}",
                f"• **ನಿವ್ವಳ ವಹಿವಾಟು ಬದಲಾವಣೆ:** {format_inr(net_ledger, True)} ({yr['totalRows']:,} ವಹಿವಾಟುಗಳು)",
            ]
            if daily_target > 0:
                lines.append(
                    f"• **ದೈನಂದಿನ ಮಾರಾಟ ಗುರಿ:** **{format_inr(daily_target)}** (ಇಂದಿನ ಮಾರಾಟ: {format_inr(d['settledRevenueInflowsINR'])} · {target_pct}% ಪೂರ್ಣ"
                    + (f" · ಬಾಕಿ {format_inr(target_gap)})" if target_gap > 0 else " · ಗುರಿ ತಲುಪಿದೆ!)")
                )
            lines.append(
                f"• **ಸುರಕ್ಷಿತ ಸ್ಟಾಕ್ ಬಜೆಟ್ (40%):** {format_inr(round(max(0.0, current_balance) * 0.4))} · **ತುರ್ತು ಮೀಸಲು (20%):** {format_inr(round(max(0.0, current_balance) * 0.2))}"
            )
            return "\n".join(lines)

        lines = [
            f"**{m['businessName']} — Store Balance & Daily Target:**",
            f"• **Current Store Balance:** **{format_inr(current_balance)}**",
            f"• **Initial Float (Opening Balance):** {format_inr(initial_float)}",
            f"• **Net Transactions (Inflows − Outflows):** {format_inr(net_ledger, True)} ({yr['totalRows']:,} txn(s))",
        ]
        if daily_target > 0:
            lines.append(
                f"• **Daily Sales Target:** **{format_inr(daily_target)}** (Today's sales: {format_inr(d['settledRevenueInflowsINR'])} · **{target_pct}%**"
                + (f" · {format_inr(target_gap)} remaining)" if target_gap > 0 else " · Target achieved!)")
            )
        lines.append(
            f"• **Recommended Restock Limit (40%):** {format_inr(round(max(0.0, current_balance) * 0.4))} · **Safety Reserve (20%):** {format_inr(round(max(0.0, current_balance) * 0.2))}"
        )
        return "\n".join(lines)

    if d["totalTransactions"] == 0 and yr["totalRows"] == 0 and not prof:
        if lang_mode == "kn":
            bal_part = (
                f"\n• **ಪ್ರಸ್ತುತ ಬ್ಯಾಲೆನ್ಸ್ (Initial Float):** **{format_inr(current_balance)}**"
                + (f"\n• **ದೈನಂದಿನ ಮಾರಾಟ ಗುರಿ:** **{format_inr(daily_target)}**" if daily_target > 0 else "")
                if (initial_float > 0 or daily_target > 0)
                else ""
            )
            return (
                f"**{m['businessName']}** ಗಾಗಿ ಇನ್ನೂ ಯಾವುದೇ ಮಾರಾಟದ ವಹಿವಾಟು ದಾಖಲಾಗಿಲ್ಲ.{bal_part}\n\n"
                f"ದಯವಿಟ್ಟು **Manual Entry** ಟ್ಯಾಬ್‌ನಲ್ಲಿ ನಿಮ್ಮ ದೈನಂದಿನ ಮಾರಾಟ ನಮೂದಿಸಿ, **User Portal** ಮೂಲಕ UPI ಪಾವತಿ ಸ್ವೀಕರಿಸಿ, ಅಥವಾ ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ."
            )
        bal_part = (
            f"\n• **Current Store Balance (Initial Float):** **{format_inr(current_balance)}**"
            + (f"\n• **Daily Sales Target:** **{format_inr(daily_target)}**" if daily_target > 0 else "")
            if (initial_float > 0 or daily_target > 0)
            else ""
        )
        return (
            f"No sales transactions are recorded for **{m['businessName']}** yet.{bal_part}\n\n"
            f"You can enter daily sales in the **Manual Entry** tab, accept live UPI payments via the **User Portal**, upload a dataset, or type numbers right here (e.g., *'Sales 15000, expenses 8000, rent 30000'*)."
        )

    pk = d["peakHour"]
    sl = d["slowestActiveHour"]
    pk_str = f"{pk['hourLabel']} ({format_inr(pk['inflow'])})" if pk else (prof.get("peakWindow") or "N/A")
    sl_str = f"{sl['hourLabel']} ({format_inr(sl['inflow'])})" if sl else (prof.get("slowWindow") or "Off-Peak")
    next_fest = fests[0] if fests else None
    restock_inr = format_inr(adv.get("restockBudget", round(d["settledRevenueInflowsINR"] * 0.4)))
    reserve_inr = format_inr(adv.get("taxAndReserve", 0))
    surplus_inr = format_inr(adv.get("reinvestableSurplus", 0))
    daily_overhead = float(prof.get("dailyFixedOverhead") or 0)
    true_op_profit = round(d["netProfitCashFlowINR"] - daily_overhead, 2)
    top_products = prof.get("topProducts") or ""
    main_suppliers = prof.get("mainSuppliers") or ""
    challenge = prof.get("businessChallenge") or ""
    city = prof.get("city") or ""

    # --- KANNADA (ಕನ್ನಡ) ---
    if lang_mode == "kn":
        if topic == "live_payments":
            live_list = [p for p in (ctx.get("recentLivePayments") or []) if p.get("direction") == "received"]
            if not live_list:
                return f"**{m['businessName']}** ಗಾಗಿ ಗ್ರಾಹಕ ಪೋರ್ಟಲ್‌ನಿಂದ ಇನ್ನೂ ಯಾವುದೇ ನೇರ UPI ಪಾವತಿ ಬಂದಿಲ್ಲ. **User Portal** ಮೂಲಕ ಪಾವತಿ ಮಾಡಿದ ತಕ್ಷಣ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ."
            tot_live = sum(float(p.get("amount") or 0) for p in live_list)
            rows_txt = "\n".join(
                f"{i+1}. **{p['counterparty']}** — +{format_inr(p['amount'])} ({p['paymentApp']} · UTR {p['upiRef']})"
                for i, p in enumerate(live_list[:5])
            )
            return f"**ಗ್ರಾಹಕ ಪೋರ್ಟಲ್‌ನ ನೇರ UPI ಪಾವತಿಗಳು ({len(live_list)} ಪಾವತಿ · ಒಟ್ಟು {format_inr(tot_live)}):**\n{rows_txt}"
        if topic == "forecast_projection":
            avg_rev = multi["avgDailyRevenueINR"] or d["settledRevenueInflowsINR"]
            avg_exp = round((multi["totalOutflowINR"] / max(1, multi["daysCount"])) if multi["daysCount"] else d["settledExpensesOutflowsINR"], 2)
            m_rev = round(avg_rev * 30, 2)
            m_exp = round(avg_exp * 30, 2)
            m_fixed = round(daily_overhead * 30, 2)
            m_net = round(m_rev - m_exp - m_fixed, 2)
            return (
                f"**30-ದಿನಗಳ ಮಾಸಿಕ ಆದಾಯ ಮತ್ತು ಲಾಭದ ಅಂದಾಜು — {m['businessName']}:**\n"
                f"• **ಅಂದಾಜು ಮಾಸಿಕ ಮಾರಾಟ:** {format_inr(m_rev)} ({format_inr(avg_rev)}/ದಿನ)\n"
                f"• **ಅಂದಾಜು ಮಾಸಿಕ ಖರ್ಚು:** {format_inr(m_exp)}"
                + (f" + ಸ್ಥಿರ ವೆಚ್ಚ {format_inr(m_fixed)}" if m_fixed > 0 else "") + "\n"
                f"• **ಅಂದಾಜು ನಿವ್ವಳ ಮಾಸಿಕ ಲಾಭ:** **{format_inr(m_net, True)}**"
            )
        if topic == "category_breakdown":
            exp_cats = ctx.get("topExpenseCategories") or []
            inf_cats = ctx.get("topInflowCategories") or []
            lines = [f"**ಆದಾಯ ಮತ್ತು ಖರ್ಚಿನ ವರ್ಗಗಳ ವಿವರ — {m['businessName']}:**"]
            if exp_cats:
                lines.append("**ಹೆಚ್ಚು ಖರ್ಚಾಗುವ ವರ್ಗಗಳು:**")
                lines.extend(f"• **{c['name']}:** {format_inr(c['total'])} ({c['count']} ವಹಿವಾಟು)" for c in exp_cats[:4])
            if inf_cats:
                lines.append("**ಪ್ರಮುಖ ಆದಾಯ ಮೂಲಗಳು:**")
                lines.extend(f"• **{c['name']}:** {format_inr(c['total'])} ({c['count']} ವಹಿವಾಟು)" for c in inf_cats[:4])
            return "\n".join(lines)
        if topic == "upi_split":
            other_line = (
                f"\n• **PhonePe / ಇತರೆ UPI:** {format_inr(d.get('otherUPIInflowINR', 0))} ({d.get('otherUPICount', 0)} ಪಾವತಿಗಳು · **{d.get('otherUPISharePct', 0)}%**)"
                if d.get("otherUPIInflowINR", 0) > 0
                else ""
            )
            return (
                f"**UPI ಆ್ಯಪ್ ಹಂಚಿಕೆ — {m['businessName']} ({date_lbl}):**\n"
                f"• **Google Pay:** {format_inr(d['googlePayInflowINR'])} ({d['googlePayCount']} ಪಾವತಿಗಳು · **{d['googlePaySharePct']}%**)\n"
                f"• **Paytm:** {format_inr(d['paytmInflowINR'])} ({d['paytmCount']} ಪಾವತಿಗಳು · **{d['paytmSharePct']}%**){other_line}\n"
                f"• **ಒಟ್ಟು ಆದಾಯ:** {format_inr(d['settledRevenueInflowsINR'])}"
            )
        if topic == "cashflow_profit":
            return (
                f"**ಲಾಭ, ಖರ್ಚು ಮತ್ತು ನಗದು ಹರಿವು — {date_lbl} ({ds_name}):**\n"
                f"• **ಇಂದಿನ ಆದಾಯ:** {format_inr(d['settledRevenueInflowsINR'])} ({d['inflowCount']} ಪಾವತಿಗಳು)\n"
                f"• **ಇಂದಿನ ಖರ್ಚು:** {format_inr(d['settledExpensesOutflowsINR'])} ({d['expenseRatioPct']}% ವೆಚ್ಚದ ಅನುಪಾತ)\n"
                f"• **ನಿವ್ವಳ ಲಾಭ:** **{format_inr(d['netProfitCashFlowINR'], True)}**\n"
                f"• **ಸ್ಟಾಕ್ ಬಜೆಟ್:** {restock_inr} · **ಮೀಸಲು ನಿಧಿ:** {reserve_inr} · **ಉಳಿತಾಯ:** {surplus_inr}\n"
                f"• **ಪೂರ್ಣ ಡೇಟಾಸೆಟ್ ({ds_range} · {yr['totalRows']:,} ದಾಖಲೆಗಳು):** ಆದಾಯ {format_inr(yr['inflowTotal'])} · ಖರ್ಚು {format_inr(yr['outflowTotal'])} · ನಿವ್ವಳ **{format_inr(ds_net, True)}**"
            )
        if topic == "problems_hourly":
            anom_txt = (
                "\n".join(f"• **{a['title']}** ({a['metric']}): {a['recommendation']}" for a in anoms)
                if anoms
                else "• ಇಂದು ಯಾವುದೇ ಗಂಭೀರ ವ್ಯಾಪಾರ ಸಮಸ್ಯೆ ಕಂಡುಬಂದಿಲ್ಲ."
            )
            return (
                f"**ವ್ಯಾಪಾರ ಸಮಸ್ಯೆಗಳು ಮತ್ತು ಗಂಟೆಗಳ ವಿಶ್ಲೇಷಣೆ — {date_lbl}:**\n"
                f"• **ಗರಿಷ್ಠ ಮಾರಾಟದ ಸಮಯ:** {pk_str}\n"
                f"• **ಕಡಿಮೆ ಮಾರಾಟದ ಸಮಯ:** {sl_str}\n"
                f"• **ಸರಾಸರಿ ಆರ್ಡರ್ ಮೌಲ್ಯ:** {format_inr(d['averageOrderValueINR'])}\n\n"
                f"**ಗುರುತಿಸಲಾದ ಸಮಸ್ಯೆಗಳು:**\n{anom_txt}"
            )
        if topic == "festival_inventory" and next_fest:
            return (
                f"**ಹಬ್ಬದ ಬೇಡಿಕೆ ಮತ್ತು ಸ್ಟಾಕ್ ಸಿದ್ಧತೆ ({m['category']}):**\n"
                f"• **ಮುಂಬರುವ ಹಬ್ಬ:** **{next_fest['name']}** ({next_fest['date']}, {next_fest['daysAway']} ದಿನಗಳು ಬಾಕಿ)\n"
                f"• **ಹೆಚ್ಚು ಬೇಡಿಕೆಯ ವಸ್ತುಗಳು:** {', '.join(next_fest['demandDrivers'])}\n"
                f"• **ಸುರಕ್ಷಿತ ಸ್ಟಾಕ್ ಬಜೆಟ್:** **{restock_inr}**\n"
                f"• **ಸಲಹೆ:** ಕಡಿಮೆ ಮಾರಾಟವಿರುವ {sl_str} ಸಮಯದಲ್ಲಿ ಹಬ್ಬದ ಆಫರ್ ನೀಡಿ."
            )
        if topic == "risk":
            return (
                f"**ಭದ್ರತೆ ಮತ್ತು ವಿಫಲ UPI ವರದಿ — {date_lbl}:**\n"
                f"• **ಮೋಸದ ಎಚ್ಚರಿಕೆಗಳು:** {d['fraudFlaggedCount']}\n"
                f"• **ವಿಫಲ UPI ಪಾವತಿಗಳು:** {d['failedTransactionsCount']} ({d['failedRatePct']}%)\n"
                f"• **ಡೇಟಾಸೆಟ್ ಒಟ್ಟು ({yr['totalRows']:,} ದಾಖಲೆಗಳು):** {yr['fraudRows']} ಮೋಸದ ಎಚ್ಚರಿಕೆಗಳು · {yr['failedRows']:,} ವಿಫಲ ವಹಿವಾಟುಗಳು."
            )
        if topic == "customers":
            top_c = "\n".join(
                f"{i+1}. **{c['name']}** — {format_inr(c['total'])} ({c['count']} ವಹಿವಾಟು)"
                for i, c in enumerate(d["topCustomers"][:4])
            ) or "ಯಾವುದೇ ಗ್ರಾಹಕರ ವಿವರ ಲಭ್ಯವಿಲ್ಲ."
            return f"**ಪ್ರಮುಖ ಗ್ರಾಹಕರ ವಿಭಾಗಗಳು ({date_lbl}):**\n{top_c}"
        if topic == "annual":
            return (
                f"**ಪೂರ್ಣ ಡೇಟಾಸೆಟ್ ವ್ಯಾಪಾರ ಸಾರಾಂಶ ({ds_range}) — {m['businessName']}:**\n"
                f"• **ಒಟ್ಟು ವಹಿವಾಟುಗಳು:** {yr['totalRows']:,} ({yr['daysCovered']} ದಿನಗಳು)\n"
                f"• **ಒಟ್ಟು ಆದಾಯ:** {format_inr(yr['inflowTotal'])} (ಸರಾಸರಿ **{format_inr(yr['avgDailyInflow'])}/ದಿನ**)\n"
                f"• **ನಿವ್ವಳ ನಗದು ಹರಿವು:** {format_inr(yr['inflowTotal'] - yr['outflowTotal'], True)}"
            )
        if topic == "profile_breakeven":
            lines = [f"**ವ್ಯಾಪಾರ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಬ್ರೇಕ್-ಈವನ್ ವಿಶ್ಲೇಷಣೆ — {m['businessName']} ({m['category']}):**"]
            if city:
                lines.append(f"• **ನಗರ / ಸ್ಥಳ:** {city} · **ಸಿಬ್ಬಂದಿ:** {prof.get('staffCount', 0)}")
            if daily_overhead > 0:
                lines.append(
                    f"• **ಮಾಸಿಕ ಬಾಡಿಗೆ + ಸ್ಥಿರ ವೆಚ್ಚ:** {format_inr(prof.get('monthlyRent', 0) + prof.get('monthlyFixedCosts', 0))} (≈ **{format_inr(daily_overhead)}/ದಿನ**)"
                )
                lines.append(
                    f"• **ನಿಜವಾದ ದೈನಂದಿನ ಲಾಭ (ಬಾಡಿಗೆ ಕಳೆದ ನಂತರ):** **{format_inr(true_op_profit, True)}**"
                )
            if top_products:
                lines.append(f"• **ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ವಸ್ತುಗಳು:** {top_products}")
            if main_suppliers:
                lines.append(f"• **ಪ್ರಮುಖ ಸಪ್ಲೈಯರ್‌ಗಳು:** {main_suppliers}")
            if challenge:
                lines.append(f"• **ನಿಮ್ಮ ಪ್ರಮುಖ ಸವಾಲು:** {challenge}")
            if len(lines) == 1:
                lines.append("• **Manual Entry** ಟ್ಯಾಬ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಬಾಡಿಗೆ, ಸಿಬ್ಬಂದಿ ಮತ್ತು ಪ್ರಮುಖ ಉತ್ಪನ್ನಗಳನ್ನು ನಮೂದಿಸಿ ನಿಖರವಾದ ಬ್ರೇಕ್-ಈವನ್ ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಿರಿ.")
            return "\n".join(lines)
        if topic == "growth_solutions":
            target_aov = format_inr(round(max(100, d["averageOrderValueINR"]) * 1.15))
            lead_app = "Google Pay" if d["googlePayInflowINR"] >= d["paytmInflowINR"] else "Paytm"
            extra_prod = f" ({top_products} ಕಾಂಬೋ ಪ್ಯಾಕ್ ಸೇರಿಸಿ)" if top_products else ""
            extra_ch = f"\n5. **ನಿಮ್ಮ ಸವಾಲಿಗೆ ಪರಿಹಾರ ({challenge}):** ಕಡಿಮೆ ಸಮಯದಲ್ಲಿ ವಿಶೇಷ UPI ಡಿಸ್ಕೌಂಟ್ ಮತ್ತು ನಿಯಮಿತ ಗ್ರಾಹಕರಿಗೆ ವಾಟ್ಸಾಪ್ ಆಫರ್ ಕಳುಹಿಸಿ." if challenge else ""
            extra_rent = f" ಬಾಡಿಗೆ ಮತ್ತು ಸ್ಥಿರ ವೆಚ್ಚ ({format_inr(daily_overhead)}/ದಿನ) ಕವರ್ ಮಾಡಲು ಕನಿಷ್ಠ {format_inr(round(daily_overhead * 2.2))}/ದಿನ ಮಾರಾಟ ಗುರಿ ಇಡಿ." if daily_overhead > 0 else ""
            return (
                f"**{m['businessName']} ಲಾಭ ಮತ್ತು ವ್ಯಾಪಾರ ಬೆಳವಣಿಗೆಯ ಪರಿಹಾರಗಳು ({m['category']}):**\n"
                f"1. **ಕಡಿಮೆ ಸಮಯದ ಮಾರಾಟ ಹೆಚ್ಚಿಸಿ:** ನಿಮ್ಮ ಕಡಿಮೆ ಮಾರಾಟದ ಸಮಯವಾದ **{sl_str}** ನಲ್ಲಿ 10% ಕಾಂಬೋ ಆಫರ್ ನೀಡಿ{extra_prod}.\n"
                f"2. **ಸರಾಸರಿ ಬಿಲ್ ಮೌಲ್ಯ (AOV) ಹೆಚ್ಚಿಸಿ:** ಪ್ರಸ್ತುತ ಸರಾಸರಿ ಬಿಲ್ {format_inr(d['averageOrderValueINR'])} ಇದೆ — ಬಂಡಲ್ ಪ್ಯಾಕ್‌ಗಳ ಮೂಲಕ **{target_aov}** ಗೆ ಹೆಚ್ಚಿಸಿ.\n"
                f"3. **ವೆಚ್ಚ ನಿಯಂತ್ರಣ ಮತ್ತು ಸ್ಟಾಕ್ ಬಜೆಟ್:** ಇಂದಿನ ಖರ್ಚು {d['expenseRatioPct']}% ಇದೆ. **{restock_inr}** ವೇಗವಾಗಿ ಮಾರಾಟವಾಗುವ ವಸ್ತುಗಳಿಗೆ ಮತ್ತು **{reserve_inr}** ಮೀಸಲು ನಿಧಿಗೆ ಇರಿಸಿ.{extra_rent}\n"
                f"4. **UPI ಗ್ರಾಹಕರನ್ನು ಮರಳಿ ಕರೆತನ್ನಿ:** ನಿಮ್ಮ ಪ್ರಮುಖ **{lead_app}** ಮತ್ತು Paytm ಗ್ರಾಹಕರಿಗೆ ಲಾಯಲ್ಟಿ ಆಫರ್ ಕಳುಹಿಸಿ"
                + (f", ಮತ್ತು **{next_fest['name']}** ({next_fest['date']}) ಗಾಗಿ {', '.join(next_fest['demandDrivers'][:2])} ಮುಂಚಿತವಾಗಿ ಸಂಗ್ರಹಿಸಿ." if next_fest else ".")
                + extra_ch
            )
        return (
            f"**{m['businessName']} — {date_lbl} ವ್ಯಾಪಾರ ಸಾರಾಂಶ:**\n"
            f"• **ಒಟ್ಟು ಮಾರಾಟ:** {format_inr(d['settledRevenueInflowsINR'])} ({d['inflowCount']} ಪಾವತಿಗಳು · AOV {format_inr(d['averageOrderValueINR'])})\n"
            f"• **ಖರ್ಚು:** {format_inr(d['settledExpensesOutflowsINR'])} · **ನಿವ್ವಳ ಲಾಭ:** **{format_inr(d['netProfitCashFlowINR'], True)}**\n"
            f"• **UPI ಹಂಚಿಕೆ:** Google Pay **{d['googlePaySharePct']}%** · Paytm **{d['paytmSharePct']}%**\n"
            f"• **ಗರಿಷ್ಠ ಸಮಯ:** {pk_str} · **ಸಮಸ್ಯೆಗಳು:** {len(anoms)}"
        )

    # --- ENGLISH ---
    if topic == "live_payments":
        live_list = [p for p in (ctx.get("recentLivePayments") or []) if p.get("direction") == "received"]
        if not live_list:
            return f"No live customer UPI payments from the **User Portal** have been received for **{m['businessName']}** yet. Open the **User Portal** to send a UPI payment and watch it appear here instantly."
        tot_live = sum(float(p.get("amount") or 0) for p in live_list)
        rows_txt = "\n".join(
            f"{i+1}. **{p['counterparty']}** — +{format_inr(p['amount'])} via {p['paymentApp']} (UTR {p['upiRef']})"
            for i, p in enumerate(live_list[:5])
        )
        return f"**Live Customer UPI Payments from User Portal ({len(live_list)} received · Total {format_inr(tot_live)}):**\n{rows_txt}"
    if topic == "forecast_projection":
        avg_rev = multi["avgDailyRevenueINR"] or d["settledRevenueInflowsINR"]
        avg_exp = round((multi["totalOutflowINR"] / max(1, multi["daysCount"])) if multi["daysCount"] else d["settledExpensesOutflowsINR"], 2)
        m_rev = round(avg_rev * 30, 2)
        m_exp = round(avg_exp * 30, 2)
        m_fixed = round(daily_overhead * 30, 2)
        m_net = round(m_rev - m_exp - m_fixed, 2)
        w_rev = round(avg_rev * 7, 2)
        return (
            f"**30-Day Revenue & Profit Forecast — {m['businessName']}:**\n"
            f"• **Projected Weekly Sales (7d):** {format_inr(w_rev)} · **Monthly Sales (30d):** {format_inr(m_rev)} ({format_inr(avg_rev)}/day avg)\n"
            f"• **Projected Monthly Expenses:** {format_inr(m_exp)}"
            + (f" + Fixed Rent/Costs **{format_inr(m_fixed)}**" if m_fixed > 0 else "") + "\n"
            f"• **Projected Monthly Net Profit:** **{format_inr(m_net, True)}**"
        )
    if topic == "category_breakdown":
        exp_cats = ctx.get("topExpenseCategories") or []
        inf_cats = ctx.get("topInflowCategories") or []
        lines = [f"**Revenue & Expense Category Breakdown — {m['businessName']}:**"]
        if exp_cats:
            lines.append("**Top Expense Categories:**")
            lines.extend(f"• **{c['name']}:** {format_inr(c['total'])} ({c['count']} txns)" for c in exp_cats[:4])
        if inf_cats:
            lines.append("**Top Revenue Streams:**")
            lines.extend(f"• **{c['name']}:** {format_inr(c['total'])} ({c['count']} txns)" for c in inf_cats[:4])
        return "\n".join(lines)
    if topic == "upi_split":
        leader = "Google Pay" if d["googlePayInflowINR"] >= d["paytmInflowINR"] else "Paytm"
        other_line = (
            f"\n• **PhonePe / Other UPI:** {format_inr(d.get('otherUPIInflowINR', 0))} ({d.get('otherUPICount', 0)} txns · **{d.get('otherUPISharePct', 0)}%**)"
            if d.get("otherUPIInflowINR", 0) > 0
            else ""
        )
        return (
            f"**UPI App Breakdown — {m['businessName']} ({date_lbl}):**\n"
            f"• **Google Pay:** {format_inr(d['googlePayInflowINR'])} ({d['googlePayCount']} txns · **{d['googlePaySharePct']}%**)\n"
            f"• **Paytm:** {format_inr(d['paytmInflowINR'])} ({d['paytmCount']} txns · **{d['paytmSharePct']}%**){other_line}\n"
            f"• **Leader:** {leader} leads between GPay & Paytm by {format_inr(abs(d['googlePayInflowINR'] - d['paytmInflowINR']))}."
        )
    if topic == "cashflow_profit":
        return (
            f"**Profit, Expenses & Cash Flow — {date_lbl} ({ds_name}):**\n"
            f"• **Day Revenue:** {format_inr(d['settledRevenueInflowsINR'])} ({d['inflowCount']} payments)\n"
            f"• **Day Expenses:** {format_inr(d['settledExpensesOutflowsINR'])} ({d['expenseRatioPct']}% ratio)\n"
            f"• **Day Net Profit:** **{format_inr(d['netProfitCashFlowINR'], True)}** ({adv.get('healthLabel', 'Active')})\n"
            f"• **Restock Budget:** {restock_inr} · **Reserve:** {reserve_inr} · **Free Surplus:** {surplus_inr}\n"
            f"• **Full Dataset ({ds_range} · {yr['totalRows']:,} rows):** Revenue **{format_inr(yr['inflowTotal'])}** · Expenses {format_inr(yr['outflowTotal'])} · Net **{format_inr(ds_net, True)}**"
        )
    if topic == "problems_hourly":
        anom_txt = (
            "\n".join(f"• **{a['title']}** ({a['metric']}): {a['recommendation']}" for a in anoms)
            if anoms
            else f"• No critical anomalies detected on {date_lbl}."
        )
        return (
            f"**Business Problem Diagnosis — {date_lbl}:**\n"
            f"• **Peak Hour:** {pk_str} · **Slowest Hour:** {sl_str}\n"
            f"• **Average Order Value:** {format_inr(d['averageOrderValueINR'])} (14-day baseline: {format_inr(multi['baselineAovINR'])})\n\n"
            f"**Detected Issues & Fixes:**\n{anom_txt}"
        )
    if topic == "festival_inventory" and next_fest:
        return (
            f"**Festival & Stock Plan — {m['category']}:**\n"
            f"• **Upcoming Festival:** **{next_fest['name']}** ({next_fest['date']}, ~{next_fest['daysAway']} days away)\n"
            f"• **High-Demand Categories:** {', '.join(next_fest['demandDrivers'])}\n"
            f"• **Recommended Restock Budget:** **{restock_inr}**\n"
            f"• **Growth Tip:** {next_fest['tailoredTip']}"
        )
    if topic == "risk":
        return (
            f"**UPI Reliability & Fraud Monitor — {date_lbl}:**\n"
            f"• **Fraud Alerts:** {d['fraudFlaggedCount']}\n"
            f"• **Failed UPIs:** {d['failedTransactionsCount']} of {d['totalTransactions']} ({d['failedRatePct']}%)\n"
            f"• **Active Dataset Total ({yr['totalRows']:,} rows · {ds_range}):** {yr['fraudRows']} fraud alerts · {yr['failedRows']:,} failed txns."
        )
    if topic == "customers":
        top_c = "\n".join(
            f"{i+1}. **{c['name']}** — {format_inr(c['total'])} ({c['count']} txns)"
            for i, c in enumerate(d["topCustomers"][:5])
        ) or "No customer inflows recorded on this date."
        return f"**Top Customer Segments — {date_lbl}:**\n{top_c}"
    if topic == "annual":
        return (
            f"**Active Dataset Summary ({ds_range}) — {m['businessName']}:**\n"
            f"• **Total Rows:** {yr['totalRows']:,} across {yr['daysCovered']} days\n"
            f"• **Total Revenue:** {format_inr(yr['inflowTotal'])} (Avg **{format_inr(yr['avgDailyInflow'])}/day**)\n"
            f"• **Net Cash Flow:** {format_inr(yr['inflowTotal'] - yr['outflowTotal'], True)}"
        )
    if topic == "trends":
        series = multi["dailySeries"]
        best = max(series, key=lambda x: x["inflow"]) if series else None
        low = min(series, key=lambda x: x["inflow"]) if series else None
        return (
            f"**14-Day Trend Comparison ({multi['daysCount']} days):**\n"
            f"• **{date_lbl} Revenue:** {format_inr(d['settledRevenueInflowsINR'])} vs **{format_inr(multi['avgDailyRevenueINR'])}** daily avg\n"
            + (f"• **Best Day:** {best['label']} ({format_inr(best['inflow'])})\n" if best else "")
            + (f"• **Slowest Day:** {low['label']} ({format_inr(low['inflow'])})" if low else "")
        )
    if topic == "profile_breakeven":
        lines = [f"**Business Profile & Break-Even Analysis — {m['businessName']} ({m['category']}):**"]
        if city or prof.get("staffCount"):
            lines.append(f"• **Location & Team:** {city or 'India'} · **{prof.get('staffCount', 0)} staff**")
        if daily_overhead > 0:
            total_fixed = prof.get("monthlyRent", 0) + prof.get("monthlyFixedCosts", 0)
            status = "Break-even covered" if true_op_profit >= 0 else f"Need {format_inr(abs(true_op_profit))}/day more margin to break even"
            lines.append(f"• **Monthly Rent + Fixed Costs:** {format_inr(total_fixed)}/month (≈ **{format_inr(daily_overhead)}/day**)")
            lines.append(f"• **True Daily Operating Profit:** **{format_inr(true_op_profit, True)}** ({status})")
        if top_products:
            lines.append(f"• **Top Selling Products:** {top_products}")
        if main_suppliers:
            lines.append(f"• **Main Suppliers:** {main_suppliers}")
        if challenge:
            lines.append(f"• **Focus Challenge:** {challenge} — prioritize high-margin bundles & off-peak UPI promos to solve this.")
        if len(lines) == 1:
            lines.append("• Add your monthly rent, fixed costs, top products, and business challenges in the **Manual Entry** tab to unlock custom break-even & margin analysis.")
        return "\n".join(lines)
    if topic == "growth_solutions":
        target_aov = format_inr(round(max(100, d["averageOrderValueINR"]) * 1.15))
        lead_app = "Google Pay" if d["googlePayInflowINR"] >= d["paytmInflowINR"] else "Paytm"
        prod_tip = f" featuring your bestsellers (**{top_products}**)" if top_products else ""
        rent_tip = (
            f" Factoring in **{format_inr(daily_overhead)}/day** fixed rent & overhead, your true operating profit is **{format_inr(true_op_profit, True)}**."
            if daily_overhead > 0
            else ""
        )
        challenge_line = (
            f"\n5. **Solve Your Stated Challenge (*{challenge}*):** Focus your daily restock & promo budget directly on fixing this bottleneck and track improvement over the next 7 days."
            if challenge
            else ""
        )
        return (
            f"**Actionable Solutions to Increase Profit — {m['businessName']} ({m['category']}):**\n"
            f"1. **Recover Slow Hours:** Revenue dipped at **{sl_str}** — run a 10% off-peak UPI combo deal{prod_tip} during that window to capture idle footfall.\n"
            f"2. **Lift Basket Size (AOV):** Your current AOV is {format_inr(d['averageOrderValueINR'])} — add checkout bundles to raise it by 15% toward **{target_aov}**.\n"
            f"3. **Control Outflows & Protect Margin:** Current expense ratio is {d['expenseRatioPct']}%. Cap restock spend at **{restock_inr}** and lock **{reserve_inr}** into reserve.{rent_tip}\n"
            f"4. **Convert Repeat UPI Buyers:** Reward frequent **{lead_app}** and Paytm payers"
            + (f", and pre-stock {', '.join(next_fest['demandDrivers'][:2])} ahead of **{next_fest['name']}** ({next_fest['date']})." if next_fest else ".")
            + challenge_line
        )

    return (
        f"**{m['businessName']} — {date_lbl} Business Summary:**\n"
        f"• **Revenue:** {format_inr(d['settledRevenueInflowsINR'])} ({d['inflowCount']} settled · AOV {format_inr(d['averageOrderValueINR'])})\n"
        f"• **Expenses:** {format_inr(d['settledExpensesOutflowsINR'])} · **Net Profit:** **{format_inr(d['netProfitCashFlowINR'], True)}**\n"
        f"• **UPI Split:** Google Pay **{d['googlePaySharePct']}%** ({format_inr(d['googlePayInflowINR'])}) · Paytm **{d['paytmSharePct']}%** ({format_inr(d['paytmInflowINR'])})\n"
        f"• **Peak Hour:** {pk_str} · **Alerts:** {len(anoms)} flagged"
    )


def build_visual_payload(topic: str, ctx: dict, lang_mode: str):
    """
    Builds a structured, real-data visual representation tailored to the merchant's exact question
    so merchants can understand insights & solutions at a glance without reading long text.
    """
    d = ctx["selectedDayMetrics"]
    multi = ctx["fourteenDayTrend"]
    yr = ctx["fullDatasetStats"]
    ds = ctx.get("activeDataset") or {}
    ds_name = ds.get("fileName") or "Uploaded Dataset"
    ds_range = ds.get("dateRange") or f"{yr['daysCovered']} days"
    ds_net = round(yr["inflowTotal"] - yr["outflowTotal"], 2)
    anoms = ctx["detectedBusinessProblems"]
    adv = ctx["cashFlowAndInventoryAdvisory"] or {}
    fests = ctx["upcomingIndianFestivals"]
    date_lbl = format_short_date(ctx["selectedDate"])
    is_kn = lang_mode == "kn"

    m = ctx["merchant"]
    initial_float = float(m.get("initialFloatINR") or 0)
    current_balance = float(m.get("currentBalanceINR") or 0)
    daily_target = float(m.get("dailyTargetINR") or 0)

    if topic == "greeting":
        return None

    # Balance & Target visual works even before the first transaction is logged!
    if topic == "balance_target":
        bal = max(0.0, current_balance)
        return {
            "type": "cashflow",
            "title": (
                f"Store Balance & Float — {m['businessName']}"
                if not is_kn
                else f"ಸ್ಟೋರ್ ಬ್ಯಾಲೆನ್ಸ್ ಮತ್ತು ಗುರಿ — {m['businessName']}"
            ),
            "inflow": round(initial_float + float(yr.get("inflowTotal") or 0), 2),
            "outflow": round(float(yr.get("outflowTotal") or 0), 2),
            "net": current_balance,
            "expenseRatioPct": (
                round((float(yr.get("outflowTotal") or 0) / max(1.0, initial_float + float(yr.get("inflowTotal") or 0))) * 100)
                if (initial_float + float(yr.get("inflowTotal") or 0)) > 0
                else 0
            ),
            "healthLabel": (
                f"Target {format_inr(daily_target)}/day"
                if daily_target > 0
                else ("Healthy Float" if current_balance > 0 else "Setup Ready")
            ),
            "restockBudget": round(bal * 0.4),
            "taxAndReserve": round(bal * 0.2),
            "reinvestableSurplus": round(bal * 0.4),
        }

    if d["totalTransactions"] == 0 and yr["totalRows"] == 0:
        return None

    # 0. Live User Portal Payments / Top Expense Categories / 30-Day Forecast Visuals
    if topic == "live_payments":
        live_list = [p for p in (ctx.get("recentLivePayments") or []) if p.get("direction") == "received"][:5]
        max_val = max((float(p.get("amount") or 0) for p in live_list), default=1)
        return {
            "type": "top_customers",
            "title": "Live User Portal UPI Payments" if not is_kn else "ಗ್ರಾಹಕ ಪೋರ್ಟಲ್‌ನ ನೇರ UPI ಪಾವತಿಗಳು",
            "items": [
                {
                    "name": f"{p['counterparty']} ({p['paymentApp']})",
                    "total": float(p["amount"]),
                    "count": 1,
                    "pct": round((float(p["amount"]) / max(1, max_val)) * 100),
                }
                for p in live_list
            ],
        }

    if topic == "category_breakdown":
        cats = (ctx.get("topExpenseCategories") or ctx.get("topInflowCategories") or [])[:5]
        max_val = max((c["total"] for c in cats), default=1)
        return {
            "type": "top_customers",
            "title": "Top Expense & Cash Categories" if not is_kn else "ಪ್ರಮುಖ ಖರ್ಚು ಮತ್ತು ಆದಾಯ ವರ್ಗಗಳು",
            "items": [
                {
                    "name": c["name"],
                    "total": c["total"],
                    "count": c["count"],
                    "pct": round((c["total"] / max(1, max_val)) * 100),
                }
                for c in cats
            ],
        }

    if topic == "forecast_projection":
        prof = ctx.get("businessProfile") or {}
        daily_oh = float(prof.get("dailyFixedOverhead") or 0)
        avg_rev = multi["avgDailyRevenueINR"] or d["settledRevenueInflowsINR"]
        avg_exp = round((multi["totalOutflowINR"] / max(1, multi["daysCount"])) if multi["daysCount"] else d["settledExpensesOutflowsINR"], 2)
        m_rev = round(avg_rev * 30, 2)
        m_out = round((avg_exp + daily_oh) * 30, 2)
        m_net = round(m_rev - m_out, 2)
        return {
            "type": "cashflow",
            "title": "30-Day Projected Revenue & Profit" if not is_kn else "30-ದಿನಗಳ ಅಂದಾಜು ಆದಾಯ ಮತ್ತು ಲಾಭ",
            "inflow": m_rev,
            "outflow": m_out,
            "net": m_net,
            "expenseRatioPct": round((m_out / m_rev) * 100) if m_rev > 0 else 0,
            "healthLabel": "Projected Profit" if m_net >= 0 else "Projected Deficit",
            "restockBudget": round(m_rev * 0.4),
            "taxAndReserve": round(max(0.0, m_net) * 0.2),
            "reinvestableSurplus": round(max(0.0, m_net) * 0.8),
        }

    # 1. Google Pay vs Paytm Split Visual
    if topic == "upi_split":
        return {
            "type": "upi_split",
            "title": f"Google Pay vs Paytm ({date_lbl})" if not is_kn else f"Google Pay vs Paytm ಹಂಚಿಕೆ ({date_lbl})",
            "gpayAmount": d["googlePayInflowINR"],
            "gpayCount": d["googlePayCount"],
            "gpayPct": d["googlePaySharePct"],
            "paytmAmount": d["paytmInflowINR"],
            "paytmCount": d["paytmCount"],
            "paytmPct": d["paytmSharePct"],
            "totalAmount": d["settledRevenueInflowsINR"],
            "leader": "Google Pay" if d["googlePayInflowINR"] >= d["paytmInflowINR"] else "Paytm",
        }

    # 2. Cash Flow, Profit, Break-Even & Restock Budget Visual
    if topic in ("cashflow_profit", "profile_breakeven"):
        prof = ctx.get("businessProfile") or {}
        daily_oh = float(prof.get("dailyFixedOverhead") or 0)
        return {
            "type": "cashflow",
            "title": (
                f"Profit & Break-Even Split ({date_lbl})"
                if not is_kn
                else f"ಲಾಭ ಮತ್ತು ಬ್ರೇಕ್-ಈವನ್ ಚಿತ್ರಣ ({date_lbl})"
            ),
            "inflow": d["settledRevenueInflowsINR"],
            "outflow": round(d["settledExpensesOutflowsINR"] + daily_oh, 2),
            "net": round(d["netProfitCashFlowINR"] - daily_oh, 2),
            "expenseRatioPct": d["expenseRatioPct"],
            "healthLabel": adv.get("healthLabel", "Active"),
            "restockBudget": adv.get("restockBudget", round(d["settledRevenueInflowsINR"] * 0.4)),
            "taxAndReserve": adv.get("taxAndReserve", 0),
            "reinvestableSurplus": adv.get("reinvestableSurplus", 0),
        }

    # 3. Hourly Sales Drops, Peaks & Detected Problems Visual
    if topic == "problems_hourly":
        pk_hr = d["peakHour"]["hour"] if d["peakHour"] else -1
        sl_hr = d["slowestActiveHour"]["hour"] if d["slowestActiveHour"] else -1
        bars = [
            {
                "label": h["hourLabel"].replace(" AM", "a").replace(" PM", "p"),
                "fullLabel": h["hourLabel"],
                "inflow": h["inflow"],
                "status": "peak" if h["hour"] == pk_hr else ("dip" if h["hour"] == sl_hr else "normal"),
            }
            for h in d.get("hourlySeries", [])
            if h["inflow"] > 0 or h["outflow"] > 0
        ]
        return {
            "type": "hourly_problems",
            "title": f"Hourly Sales & Problem Map ({date_lbl})" if not is_kn else f"ಗಂಟೆಗಳ ಮಾರಾಟ ಮತ್ತು ಸಮಸ್ಯೆ ನಕ್ಷೆ ({date_lbl})",
            "bars": bars,
            "peakHour": d["peakHour"],
            "slowestHour": d["slowestActiveHour"],
            "aov": d["averageOrderValueINR"],
            "baselineAov": multi["baselineAovINR"],
            "anomalies": [
                {
                    "severity": a["severity"],
                    "title": a["title"],
                    "metric": a["metric"],
                    "fix": a["recommendation"],
                }
                for a in anoms[:3]
            ],
        }

    # 4. Festival & Inventory Restock Visual
    if topic == "festival_inventory":
        fest = fests[0] if fests else None
        return {
            "type": "festival_plan",
            "title": "Festival Demand & Stock Plan" if not is_kn else "ಹಬ್ಬದ ಬೇಡಿಕೆ ಮತ್ತು ಸ್ಟಾಕ್ ಯೋಜನೆ",
            "festivalName": fest["name"] if fest else "Seasonal Demand",
            "festivalDate": fest["date"] if fest else date_lbl,
            "daysAway": fest["daysAway"] if fest else 7,
            "season": fest["season"] if fest else "",
            "demandDrivers": fest["demandDrivers"] if fest else [],
            "restockBudget": adv.get("restockBudget", round(d["settledRevenueInflowsINR"] * 0.4)),
            "inflowTotal": d["settledRevenueInflowsINR"],
            "slowHour": d["slowestActiveHour"]["hourLabel"] if d["slowestActiveHour"] else "Afternoon",
        }

    # 5. Fraud & UPI Failure Reliability Visual
    if topic == "risk":
        total = max(1, d["totalTransactions"])
        success_cnt = max(0, total - d["failedTransactionsCount"])
        success_pct = round((success_cnt / total) * 100)
        return {
            "type": "risk_monitor",
            "title": f"UPI Reliability & Fraud Shield ({date_lbl})" if not is_kn else f"UPI ಭದ್ರತೆ ಮತ್ತು ವಿಫಲತೆ ವರದಿ ({date_lbl})",
            "successCount": success_cnt,
            "failedCount": d["failedTransactionsCount"],
            "successPct": success_pct,
            "failedPct": d["failedRatePct"],
            "fraudCount": d["fraudFlaggedCount"],
            "yearFraud": yr["fraudRows"],
            "yearFailed": yr["failedRows"],
            "yearTotal": yr["totalRows"],
        }

    # 6. 14-Day Revenue Trend Visual
    if topic == "trends":
        series = multi.get("dailySeries", [])
        best = max(series, key=lambda x: x["inflow"]) if series else None
        low = min(series, key=lambda x: x["inflow"]) if series else None
        return {
            "type": "trend_chart",
            "title": f"14-Day Revenue Trend ({multi['daysCount']} days)" if not is_kn else f"14-ದಿನಗಳ ಆದಾಯ ಪ್ರವೃತ್ತಿ ({multi['daysCount']} ದಿನಗಳು)",
            "series": [{"label": s["label"], "inflow": s["inflow"], "net": s["net"]} for s in series],
            "avgDaily": multi["avgDailyRevenueINR"],
            "bestDay": {"label": best["label"], "inflow": best["inflow"]} if best else None,
            "lowDay": {"label": low["label"], "inflow": low["inflow"]} if low else None,
        }

    # 7. Top Customer Segments Ranked Visual
    if topic == "customers":
        top_c = d.get("topCustomers", [])[:5]
        max_val = max((c["total"] for c in top_c), default=1)
        return {
            "type": "top_customers",
            "title": f"Top Customer Segments ({date_lbl})" if not is_kn else f"ಪ್ರಮುಖ ಗ್ರಾಹಕರ ವಿಭಾಗಗಳು ({date_lbl})",
            "items": [
                {
                    "name": c["name"],
                    "total": c["total"],
                    "count": c["count"],
                    "pct": round((c["total"] / max(1, max_val)) * 100),
                }
                for c in top_c
            ],
        }

    # 8. Active Dataset Overview Visual
    if topic == "annual":
        yr_tot = yr["gpayTotal"] + yr["paytmTotal"]
        yr_gp = round((yr["gpayTotal"] / yr_tot) * 100) if yr_tot > 0 else 62
        return {
            "type": "annual_overview",
            "title": f"Dataset Overview ({ds_range})" if not is_kn else f"ಪೂರ್ಣ ಡೇಟಾಸೆಟ್ ಕಾರ್ಯಕ್ಷಮತೆ ({ds_range})",
            "totalRows": yr["totalRows"],
            "daysCovered": yr["daysCovered"],
            "inflowTotal": yr["inflowTotal"],
            "outflowTotal": yr["outflowTotal"],
            "netTotal": round(yr["inflowTotal"] - yr["outflowTotal"], 2),
            "avgDaily": yr["avgDailyInflow"],
            "gpayPct": yr_gp,
            "paytmPct": 100 - yr_gp,
        }

    # 9. Visual Action Roadmap (Growth & Solutions)
    if topic == "growth_solutions":
        fest = fests[0] if fests else None
        slow_lbl = d["slowestActiveHour"]["hourLabel"] if d["slowestActiveHour"] else "Off-Peak"
        restock = adv.get("restockBudget", round(d["settledRevenueInflowsINR"] * 0.4))
        reserve = adv.get("taxAndReserve", 0)
        return {
            "type": "action_roadmap",
            "title": "3-Step Visual Growth Plan" if not is_kn else "3-ಹಂತದ ವ್ಯಾಪಾರ ಬೆಳವಣಿಗೆ ಯೋಜನೆ",
            "steps": [
                {
                    "icon": "clock",
                    "badge": slow_lbl,
                    "title": "Boost Slow Hours" if not is_kn else "ಕಡಿಮೆ ಸಮಯದ ಮಾರಾಟ ಹೆಚ್ಚಿಸಿ",
                    "metric": "+10% UPI Offer" if not is_kn else "10% UPI ಆಫರ್",
                },
                {
                    "icon": "wallet",
                    "badge": format_inr(restock),
                    "title": "Smart Restock Budget" if not is_kn else "ಸ್ಮಾರ್ಟ್ ಸ್ಟಾಕ್ ಬಜೆಟ್",
                    "metric": (f"Reserve {format_inr(reserve)}" if not is_kn else f"ಮೀಸಲು {format_inr(reserve)}"),
                },
                {
                    "icon": "festival",
                    "badge": fest["name"] if fest else ("Weekend Rush" if not is_kn else "ವಾರಾಂತ್ಯದ ಬೇಡಿಕೆ"),
                    "title": "Seasonal Prep" if not is_kn else "ಹಬ್ಬದ ಸಿದ್ಧತೆ",
                    "metric": (f"{fest['daysAway']}d left" if fest else "Ready"),
                },
            ],
        }

    # 10. Default All-in-One Daily Visual Snapshot
    spark = [
        {
            "label": h["hourLabel"].replace(" AM", "a").replace(" PM", "p"),
            "inflow": h["inflow"],
        }
        for h in d.get("hourlySeries", [])
        if h["inflow"] > 0
    ]
    return {
        "type": "daily_snapshot",
        "title": f"Visual Snapshot · {date_lbl}" if not is_kn else f"ದೈನಂದಿನ ಚಿತ್ರಣ · {date_lbl}",
        "revenue": d["settledRevenueInflowsINR"],
        "expenses": d["settledExpensesOutflowsINR"],
        "net": d["netProfitCashFlowINR"],
        "gpayPct": d["googlePaySharePct"],
        "paytmPct": d["paytmSharePct"],
        "alertsCount": len(anoms),
        "spark": spark,
    }



def generate_bilingual_reply(
    conn,
    project_root: str,
    merchant: dict,
    question: str,
    history: list,
    selected_date: str = "",
    language_pref: str = "en",
) -> dict:
    lang_mode = detect_language_mode(question, language_pref)

    # Reject questions outside the merchant's business scope.
    if not _is_business_related_question(question, history or []):
        refusal = OUT_OF_SCOPE_KN if lang_mode == "kn" else OUT_OF_SCOPE_EN
        return {
            "text": refusal,
            "mode": "business-only-filter",
            "detectedLanguage": lang_mode,
            "suggestedFollowups": _followups_for(lang_mode),
            "visual": None,
            "geminiFallbackReason": None,
        }

    context = build_merchant_ai_context(conn, merchant, selected_date)
    api_key = load_env_gemini_key(project_root, conn)

    # Check for business numbers entered directly in chat.
    inline_metrics = _extract_inline_business_metrics(question)

    if inline_metrics and not api_key:
        reply_text, visual = _build_inline_analysis(
            inline_metrics, merchant, lang_mode
        )
        return {
            "text": reply_text,
            "mode": "python-onspot-analyzer",
            "detectedLanguage": lang_mode,
            "suggestedFollowups": _followups_for(lang_mode),
            "visual": visual,
            "geminiFallbackReason": None,
        }

    engine_mode = "python-bilingual-ai"
    gemini_error = None

    if api_key:
        try:
            reply_text = _call_gemini_backend(
                api_key=api_key,
                question=question,
                history=history,
                context=context,
                lang_mode=lang_mode,
            )
            engine_mode = "gemini-api"

        except Exception as exc:
            gemini_error = str(exc)

            if inline_metrics:
                reply_text, _ = _build_inline_analysis(
                    inline_metrics, merchant, lang_mode
                )
            else:
                reply_text = _build_local_response(
                    question, history, context, lang_mode
                )

    else:
        reply_text = _build_local_response(
            question, history, context, lang_mode
        )

    if inline_metrics:
        _, visual = _build_inline_analysis(
            inline_metrics, merchant, lang_mode
        )
    else:
        topic = _detect_topic(
            (question or "").lower(), history
        )
        visual = build_visual_payload(
            topic, context, lang_mode
        )

    return {
        "text": reply_text,
        "mode": engine_mode,
        "detectedLanguage": lang_mode,
        "suggestedFollowups": _followups_for(lang_mode),
        "visual": visual,
        "geminiFallbackReason": gemini_error,
    }
