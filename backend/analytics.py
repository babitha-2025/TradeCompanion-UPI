
"""
Financial Analytics, Statistical Anomaly Detection & Local Data-Grounded Business Assistant.
Operates directly on SQLite queries over the transaction database.
"""

import statistics
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from festivals import get_upcoming_festivals


# Fast in-memory analytics cache (invalidated automatically on any write/upload)
_STATS_CACHE = {}
_DASHBOARD_CACHE = {}
_ALL_MERCHANTS_STATS_CACHE = None


def invalidate_analytics_cache():
    global _ALL_MERCHANTS_STATS_CACHE
    _STATS_CACHE.clear()
    _DASHBOARD_CACHE.clear()
    _ALL_MERCHANTS_STATS_CACHE = None


def get_all_merchants_full_year_stats(conn) -> dict:
    """Single GROUP BY query over all transactions."""
    global _ALL_MERCHANTS_STATS_CACHE

    if _ALL_MERCHANTS_STATS_CACHE is not None:
        return _ALL_MERCHANTS_STATS_CACHE

    rows = conn.execute(
        """
        SELECT
            merchant_id,
            COUNT(*) AS total_rows,
            SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) AS success_rows,
            SUM(CASE WHEN status != 'SUCCESS' THEN 1 ELSE 0 END) AS failed_rows,
            SUM(CASE WHEN fraud_flag = 1 THEN 1 ELSE 0 END) AS fraud_rows,
            SUM(CASE WHEN status = 'SUCCESS' AND direction = 'received' THEN amount ELSE 0 END) AS inflow_total,
            SUM(CASE WHEN status = 'SUCCESS' AND direction = 'sent' THEN amount ELSE 0 END) AS outflow_total,
            SUM(CASE WHEN status = 'SUCCESS' AND direction = 'received' AND payment_app = 'Google Pay' THEN amount ELSE 0 END) AS gpay_total,
            SUM(CASE WHEN status = 'SUCCESS' AND direction = 'received' AND payment_app = 'Paytm' THEN amount ELSE 0 END) AS paytm_total,
            COUNT(DISTINCT date_key) AS days_covered
        FROM transactions
        GROUP BY merchant_id
        """
    ).fetchall()

    result = {}

    for row in rows:
        mid = row["merchant_id"]

        if not mid:
            continue

        days = max(1, int(row["days_covered"] or 1))
        inflow_total = float(row["inflow_total"] or 0)

        stats = {
            "totalRows": int(row["total_rows"] or 0),
            "successRows": int(row["success_rows"] or 0),
            "failedRows": int(row["failed_rows"] or 0),
            "fraudRows": int(row["fraud_rows"] or 0),
            "inflowTotal": round(inflow_total, 2),
            "outflowTotal": round(float(row["outflow_total"] or 0), 2),
            "gpayTotal": round(float(row["gpay_total"] or 0), 2),
            "paytmTotal": round(float(row["paytm_total"] or 0), 2),
            "avgDailyInflow": round(inflow_total / days),
            "daysCovered": days,
        }

        result[mid] = stats
        _STATS_CACHE[mid] = stats

    _ALL_MERCHANTS_STATS_CACHE = result
    return result


def format_inr(amount: float, show_sign: bool = False) -> str:
    val = float(amount or 0)
    neg = val < 0
    n = round(abs(val))
    s = str(n)

    if len(s) > 3:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []

        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]

        if rest:
            parts.insert(0, rest)

        formatted = ",".join(parts) + "," + last3
    else:
        formatted = s

    if neg:
        return f"-₹{formatted}"

    if show_sign and val > 0:
        return f"+₹{formatted}"

    return f"₹{formatted}"


def format_short_date(date_key: str) -> str:
    try:
        return datetime.strptime(date_key[:10], "%Y-%m-%d").strftime("%d %b %Y")
    except Exception:
        return date_key or "—"


def hour_label(hr: int) -> str:
    if hr == 0:
        return "12 AM"
    if hr < 12:
        return f"{hr} AM"
    if hr == 12:
        return "12 PM"
    return f"{hr - 12} PM"


def get_merchant_full_year_stats(conn, merchant_id: str) -> dict:
    if merchant_id in _STATS_CACHE:
        return _STATS_CACHE[merchant_id]

    all_stats = get_all_merchants_full_year_stats(conn)

    if merchant_id in all_stats:
        return all_stats[merchant_id]

    empty = {
        "totalRows": 0,
        "successRows": 0,
        "failedRows": 0,
        "fraudRows": 0,
        "inflowTotal": 0.0,
        "outflowTotal": 0.0,
        "gpayTotal": 0.0,
        "paytmTotal": 0.0,
        "avgDailyInflow": 0,
        "daysCovered": 1,
    }

    _STATS_CACHE[merchant_id] = empty
    return empty


def compute_merchant_dashboard(
    conn,
    merchant: dict,
    selected_date: str = "",
    scope: str = "all",
) -> dict:

    merchant_id = merchant["id"]
    norm_scope = scope if scope in ("all", "dataset", "live", "manual") else "all"

    cache_key = (merchant_id, selected_date or "__latest__", norm_scope)

    if cache_key in _DASHBOARD_CACHE:
        return _DASHBOARD_CACHE[cache_key]

    scope_sql = ""

    if norm_scope == "dataset":
        scope_sql = " AND source_origin = 'dataset'"
    elif norm_scope == "live":
        scope_sql = " AND source_origin IN ('user_portal', 'live')"
    elif norm_scope == "manual":
        scope_sql = " AND source_origin = 'manual'"

    # Unified source counts across all origins for this merchant
    origin_rows = conn.execute(
        """
        SELECT source_origin, COUNT(*) AS cnt
        FROM transactions
        WHERE merchant_id = ?
        GROUP BY source_origin
        """,
        (merchant_id,),
    ).fetchall()

    origin_counts = {
        r["source_origin"]: int(r["cnt"] or 0)
        for r in origin_rows
    }

    dataset_rows_cnt = origin_counts.get("dataset", 0)
    manual_rows_cnt = origin_counts.get("manual", 0)
    live_rows_cnt = (
        origin_counts.get("user_portal", 0)
        + origin_counts.get("live", 0)
    )

    # Available dates
    date_rows = conn.execute(
        f"""
        SELECT
            date_key,
            COUNT(*) AS cnt,
            SUM(CASE WHEN source_origin IN ('dataset', 'manual') THEN 1 ELSE 0 END) AS ds_cnt
        FROM transactions
        WHERE merchant_id = ?{scope_sql}
        GROUP BY date_key
        ORDER BY date_key DESC
        """,
        (merchant_id,),
    ).fetchall()

    available_dates = [r["date_key"] for r in date_rows]

    
    if not selected_date or selected_date not in available_dates:
        manual_date = conn.execute(
            f"""
            SELECT MAX(date_key) AS d
            FROM transactions
            WHERE merchant_id = ?
            AND source_origin = 'manual'{scope_sql}
            """,
            (merchant_id,),
        ).fetchone()

        manual_d = (
            manual_date["d"]
            if manual_date and manual_date["d"]
            else None
        )

        dataset_d = next(
            (
                r["date_key"]
                for r in date_rows
                if (r["ds_cnt"] or 0) > 0
            ),
            None,
        )

        if manual_d and (not dataset_d or manual_d >= dataset_d):
            selected_date = manual_d
        elif dataset_d:
            selected_date = dataset_d
        else:
            selected_date = (
                available_dates[0]
                if available_dates
                else datetime.now(ZoneInfo("Asia/Kolkata")).strftime("%Y-%m-%d")
            )

        if selected_date not in available_dates:
            latest_date_row = conn.execute(
                f"""
                SELECT MAX(date_key) AS d
                FROM transactions
                WHERE merchant_id = ?{scope_sql}
                """,
                (merchant_id,),
            ).fetchone()

            latest_date = (
                latest_date_row["d"]
                if latest_date_row and latest_date_row["d"]
                else None
            )

            selected_date = (
                latest_date
                or datetime.now(ZoneInfo("Asia/Kolkata")).strftime("%Y-%m-%d")
            )


    day_rows = conn.execute(
        f"""
        SELECT *
        FROM transactions
        WHERE merchant_id = ?
        AND date_key = ?{scope_sql}
        ORDER BY timestamp DESC
        """,
        (merchant_id, selected_date),
    ).fetchall()

    buckets = [
        {
            "hour": h,
            "hourLabel": hour_label(h),
            "inflow": 0.0,
            "outflow": 0.0,
            "net": 0.0,
            "count": 0,
            "inflowCount": 0,
            "gpay": 0.0,
            "paytm": 0.0,
        }
        for h in range(24)
    ]

    inflow_total = 0.0
    outflow_total = 0.0
    inflow_count = 0
    outflow_count = 0
    failed_count = 0
    fraud_count = 0

    gpay_amt = 0.0
    gpay_cnt = 0
    paytm_amt = 0.0
    paytm_cnt = 0
    other_amt = 0.0
    other_cnt = 0

    party_totals = {}

    for r in day_rows:
        if r["fraud_flag"]:
            fraud_count += 1

        if r["status"] and r["status"] != "SUCCESS":
            failed_count += 1
            continue

        amt = float(r["amount"] or 0)
        hr = max(0, min(23, int(r["hour"] or 0)))
        b = buckets[hr]

        b["count"] += 1

        if r["direction"] == "received":
            inflow_total += amt
            inflow_count += 1
            b["inflow"] += amt
            b["inflowCount"] += 1

            if r["payment_app"] == "Google Pay":
                gpay_amt += amt
                gpay_cnt += 1
                b["gpay"] += amt

            elif r["payment_app"] == "Paytm":
                paytm_amt += amt
                paytm_cnt += 1
                b["paytm"] += amt

            else:
                other_amt += amt
                other_cnt += 1

        else:
            outflow_total += amt
            outflow_count += 1
            b["outflow"] += amt

        b["net"] = b["inflow"] - b["outflow"]

        pkey = (r["direction"], r["counterparty"])

        if pkey not in party_totals:
            party_totals[pkey] = {
                "name": r["counterparty"],
                "upiId": r["upi_id"],
                "direction": r["direction"],
                "total": 0.0,
                "count": 0,
                "apps": set(),
            }

        party_totals[pkey]["total"] += amt
        party_totals[pkey]["count"] += 1
        party_totals[pkey]["apps"].add(r["payment_app"])

    active_hours = [b for b in buckets if b["count"] > 0]

    start_hr = min([8] + [b["hour"] for b in active_hours])
    end_hr = max([21] + [b["hour"] for b in active_hours])

    hourly_series = buckets[start_hr:end_hr + 1]

    inflow_hours = [b for b in hourly_series if b["inflow"] > 0]

    peak_hour = (
        max(inflow_hours, key=lambda b: b["inflow"])
        if inflow_hours
        else None
    )

    slowest_hour = (
        min(inflow_hours, key=lambda b: b["inflow"])
        if len(inflow_hours) > 1
        else None
    )

    src_total = gpay_amt + paytm_amt + other_amt

    gpay_pct = round((gpay_amt / src_total) * 100) if src_total > 0 else 0
    paytm_pct = round((paytm_amt / src_total) * 100) if src_total > 0 else 0

    other_pct = (
        max(0, 100 - gpay_pct - paytm_pct)
        if src_total > 0
        else 0
    )

    aov = inflow_total / inflow_count if inflow_count > 0 else 0.0
    net_cash_flow = inflow_total - outflow_total

    expense_ratio_pct = (
        round((outflow_total / inflow_total) * 100)
        if inflow_total > 0
        else 0
    )

    txn_count = len(day_rows)

    failed_rate_pct = (
        round((failed_count / txn_count) * 100)
        if txn_count > 0
        else 0
    )

    top_customers = sorted(
        [
            {**v, "apps": list(v["apps"])}
            for v in party_totals.values()
            if v["direction"] == "received"
        ],
        key=lambda x: x["total"],
        reverse=True,
    )[:5]

    top_suppliers = sorted(
        [
            {**v, "apps": list(v["apps"])}
            for v in party_totals.values()
            if v["direction"] == "sent"
        ],
        key=lambda x: x["total"],
        reverse=True,
    )[:5]

    daily_metrics = {
        "dateKey": selected_date,
        "txnCount": txn_count,
        "failedCount": failed_count,
        "failedRatePct": failed_rate_pct,
        "fraudCount": fraud_count,
        "inflowTotal": round(inflow_total, 2),
        "outflowTotal": round(outflow_total, 2),
        "netCashFlow": round(net_cash_flow, 2),
        "inflowCount": inflow_count,
        "outflowCount": outflow_count,
        "avgOrderValue": round(aov, 2),
        "expenseRatioPct": expense_ratio_pct,
        "hourlySeries": hourly_series,
        "peakHour": peak_hour,
        "slowestActiveHour": slowest_hour,
        "sourceSplit": {
            "gpayAmount": round(gpay_amt, 2),
            "gpayCount": gpay_cnt,
            "gpaySharePct": gpay_pct,
            "paytmAmount": round(paytm_amt, 2),
            "paytmCount": paytm_cnt,
            "paytmSharePct": paytm_pct,
            "otherAmount": round(other_amt, 2),
            "otherCount": other_cnt,
            "otherSharePct": other_pct,
        },
        "topCustomers": top_customers,
        "topSuppliers": top_suppliers,
    }

    try:
        end_dt = datetime.strptime(
            selected_date,
            "%Y-%m-%d",
        ).date()
    except ValueError:
        end_dt = datetime.today().date()

    start_dt = end_dt - timedelta(days=13)

    trend_rows = conn.execute(
        f"""
        SELECT
            date_key,
            SUM(CASE WHEN direction = 'received' THEN amount ELSE 0 END) AS inflow,
            SUM(CASE WHEN direction = 'sent' THEN amount ELSE 0 END) AS outflow,
            COUNT(*) AS cnt,
            SUM(CASE WHEN direction = 'received' THEN 1 ELSE 0 END) AS inflow_cnt,
            SUM(CASE WHEN direction = 'received' AND payment_app = 'Google Pay' THEN amount ELSE 0 END) AS gpay,
            SUM(CASE WHEN direction = 'received' AND payment_app = 'Paytm' THEN amount ELSE 0 END) AS paytm
        FROM transactions
        WHERE merchant_id = ?
        AND status = 'SUCCESS'
        AND date_key BETWEEN ? AND ?{scope_sql}
        GROUP BY date_key
        ORDER BY date_key ASC
        """,
        (
            merchant_id,
            start_dt.strftime("%Y-%m-%d"),
            end_dt.strftime("%Y-%m-%d"),
        ),
    ).fetchall()

    series = []

    for tr in trend_rows:
        inf = float(tr["inflow"] or 0)
        outf = float(tr["outflow"] or 0)
        ic = int(tr["inflow_cnt"] or 0)

        try:
            lbl = datetime.strptime(
                tr["date_key"],
                "%Y-%m-%d",
            ).strftime("%d %b")
        except Exception:
            lbl = tr["date_key"]

        series.append({
            "date": tr["date_key"],
            "label": lbl,
            "inflow": round(inf, 2),
            "outflow": round(outf, 2),
            "net": round(inf - outf, 2),
            "count": int(tr["cnt"] or 0),
            "inflowCount": ic,
            "aov": round(inf / ic) if ic > 0 else 0,
            "gpay": round(float(tr["gpay"] or 0), 2),
            "paytm": round(float(tr["paytm"] or 0), 2),
        })

    days_count = len(series)

    total_inf_window = sum(d["inflow"] for d in series)
    total_out_window = sum(d["outflow"] for d in series)
    total_ic_window = sum(d["inflowCount"] for d in series)

    multi_day_trends = {
        "series": series,
        "daysCount": days_count,
        "totalInflow": round(total_inf_window, 2),
        "totalOutflow": round(total_out_window, 2),
        "totalNet": round(total_inf_window - total_out_window, 2),
        "avgDailyRevenue": (
            round(total_inf_window / days_count, 2)
            if days_count
            else 0
        ),
        "baselineAov": (
            round(total_inf_window / total_ic_window, 2)
            if total_ic_window
            else 0
        ),
    }

    prof_row = conn.execute(
        """
        SELECT *
        FROM merchant_business_profiles
        WHERE merchant_id = ?
        """,
        (merchant_id,),
    ).fetchone()

    business_profile = None

    if prof_row:
        monthly_rent = float(prof_row["monthly_rent"] or 0)
        monthly_fixed = float(prof_row["monthly_fixed_costs"] or 0)

        daily_overhead = round(
            (monthly_rent + monthly_fixed) / 30.0,
            2,
        )

        business_profile = {
            "merchantId": merchant_id,
            "city": prof_row["city"] or "",
            "staffCount": int(prof_row["staff_count"] or 0),
            "monthlyRent": monthly_rent,
            "monthlyFixedCosts": monthly_fixed,
            "dailyFixedOverhead": daily_overhead,
            "topProducts": prof_row["top_products"] or "",
            "mainSuppliers": prof_row["main_suppliers"] or "",
            "peakWindow": prof_row["peak_window"] or "",
            "slowWindow": prof_row["slow_window"] or "",
            "businessChallenge": prof_row["business_challenge"] or "",
            "notes": prof_row["notes"] or "",
            "updatedAt": prof_row["updated_at"] or "",
        }

    anomalies = detect_anomalies(
        daily_metrics,
        multi_day_trends,
        merchant,
    )

    advisory = build_cash_flow_advisory(
        daily_metrics,
        merchant,
        business_profile,
    )

    cultural = build_cultural_suggestions(
        merchant,
        daily_metrics,
        selected_date,
    )

    proposals = build_agent_proposals(
        merchant,
        daily_metrics,
        anomalies,
        selected_date,
    )

    live_rows = conn.execute(
        """
        SELECT id, merchant_id, counterparty, upi_id, amount, direction,
               payment_app, upi_ref, timestamp, date_key, note, category, status, source_origin
        FROM transactions
        WHERE merchant_id = ?
        AND source_origin IN ('user_portal', 'live')
        ORDER BY timestamp DESC
        LIMIT 25
        """,
        (merchant_id,),
    ).fetchall()

    recent_live_payments = [
        {
            "id": r["id"],
            "merchantId": r["merchant_id"],
            "counterparty": r["counterparty"],
            "upiId": r["upi_id"],
            "amount": float(r["amount"] or 0),
            "direction": r["direction"],
            "paymentApp": r["payment_app"],
            "upiRef": r["upi_ref"],
            "timestamp": r["timestamp"],
            "dateKey": r["date_key"],
            "note": r["note"],
            "category": r["category"],
            "status": r["status"],
            "sourceOrigin": r["source_origin"],
        }
        for r in live_rows
    ]

    cat_rows = conn.execute(
        f"""
        SELECT
            direction,
            COALESCE(NULLIF(TRIM(category), ''), 'General') AS cat,
            ROUND(SUM(amount), 2) AS total,
            COUNT(*) AS cnt
        FROM transactions
        WHERE merchant_id = ?
        AND status = 'SUCCESS'{scope_sql}
        GROUP BY direction, cat
        ORDER BY total DESC
        """,
        (merchant_id,),
    ).fetchall()

    top_inflow_categories = [
        {
            "name": r["cat"],
            "total": float(r["total"] or 0),
            "count": int(r["cnt"] or 0),
        }
        for r in cat_rows
        if r["direction"] == "received"
    ][:6]

    top_expense_categories = [
        {
            "name": r["cat"],
            "total": float(r["total"] or 0),
            "count": int(r["cnt"] or 0),
        }
        for r in cat_rows
        if r["direction"] == "sent"
    ][:6]

    payload = {
        "scope": norm_scope,
        "availableDates": available_dates,
        "selectedDate": selected_date,
        "dailyMetrics": daily_metrics,
        "multiDayTrends": multi_day_trends,
        "anomalies": anomalies,
        "advisory": advisory,
        "culturalSuggestions": cultural,
        "proposals": proposals,
        "recentLivePayments": recent_live_payments,
        "businessProfile": business_profile,
        "topInflowCategories": top_inflow_categories,
        "topExpenseCategories": top_expense_categories,
        "dataSourceSummary": {
            "datasetRows": dataset_rows_cnt,
            "manualRows": manual_rows_cnt,
            "liveUserPortalRows": live_rows_cnt,
            "totalRows": (
                dataset_rows_cnt
                + manual_rows_cnt
                + live_rows_cnt
            ),
            "hasBusinessProfile": bool(business_profile),
        },
    }

    _DASHBOARD_CACHE[cache_key] = payload
    _DASHBOARD_CACHE[
        (merchant_id, selected_date, norm_scope)
    ] = payload

    return payload


def detect_anomalies(
    daily: dict,
    multi: dict,
    merchant: dict = None,
) -> list:

    anomalies = []

    if daily["txnCount"] == 0:
        return anomalies

    daily_target = float(
        (merchant or {}).get("dailyTarget") or 0
    )

    if daily_target > 0 and daily["inflowTotal"] < daily_target * 0.7:
        pct_done = round(
            (daily["inflowTotal"] / daily_target) * 100
        )

        gap = round(
            daily_target - daily["inflowTotal"],
            2,
        )

        anomalies.append({
            "id": "anom-target-gap",
            "severity": "critical" if pct_done < 30 else "warning",
            "title": (
                "Sales Far Below Daily Target"
                if pct_done < 30
                else "Below Daily Sales Target"
            ),
            "metric": f"{pct_done}% of {format_inr(daily_target)} goal",
            "detail": (
                f"Today's sales ({format_inr(daily['inflowTotal'])}) "
                f"are {format_inr(gap)} short of your "
                f"{format_inr(daily_target)} daily target."
            ),
            "recommendation": (
                "Push quick UPI bundle offers to bring in more orders, "
                "or log any remaining cash/UPI sales in Manual Entry."
            ),
        })

    if daily["inflowCount"] < 5:
        anomalies.append({
            "id": "anom-low-volume",
            "severity": "warning",
            "title": "Low Customer Order Volume",
            "metric": (
                f"Only {daily['inflowCount']} sale"
                f"{'s' if daily['inflowCount'] != 1 else ''} today"
            ),
            "detail": (
                f"Security monitoring detected {daily['fraudCount']} "
                f"fraud-flagged UPI attempt(s) on "
                f"{format_short_date(daily['dateKey'])}."
            ),
            "recommendation": (
                "Drive more customer footfall with a quick UPI discount, "
                "or upload more sales records to unlock deeper trend analysis."
            ),
        })

    if daily["fraudCount"] > 0:
        anomalies.append({
            "id": "anom-fraud-flag",
            "severity": "critical",
            "title": "Suspicious / Fraud-Flagged UPI Transaction",
            "metric": f"{daily['fraudCount']} flagged txn(s)",
            "detail": (
                f"TradeCompanion security monitoring detected "
                f"{daily['fraudCount']} fraud-flagged UPI attempt(s) "
                f"on {format_short_date(daily['dateKey'])}."
            ),
            "recommendation": (
                "Cross-check UTR settlement in your bank statement "
                "before dispatching high-value goods."
            ),
        })

    if daily["failedCount"] > 0 and daily["failedRatePct"] >= 5:
        anomalies.append({
            "id": "anom-failed-rate",
            "severity": (
                "critical"
                if daily["failedRatePct"] >= 10
                else "warning"
            ),
            "title": "Elevated UPI Failure Rate",
            "metric": (
                f"{daily['failedRatePct']}% failed "
                f"({daily['failedCount']})"
            ),
            "detail": (
                f"{daily['failedCount']} of {daily['txnCount']} "
                "UPI attempts failed due to bank/network errors."
            ),
            "recommendation": (
                "Keep both Google Pay and Paytm backup QR standees "
                "visible at checkout."
            ),
        })

    if daily["inflowTotal"] > 0 and daily["expenseRatioPct"] >= 55:
        anomalies.append({
            "id": "anom-expense-ratio",
            "severity": (
                "critical"
                if daily["expenseRatioPct"] >= 80
                else "warning"
            ),
            "title": "High Outflow-to-Inflow Ratio",
            "metric": f"{daily['expenseRatioPct']}% expense ratio",
            "detail": (
                f"Outflows ({format_inr(daily['outflowTotal'])}) "
                f"consumed {daily['expenseRatioPct']}% of daily inflows "
                f"({format_inr(daily['inflowTotal'])})."
            ),
            "recommendation": (
                "Stagger supplier payouts across two settlement cycles "
                "to preserve daily working float."
            ),
        })

    if (
        multi["daysCount"] > 1
        and multi["baselineAov"] > 0
        and daily["avgOrderValue"] > 0
    ):
        if daily["avgOrderValue"] < multi["baselineAov"] * 0.88:
            drop_pct = round(
                (
                    (multi["baselineAov"] - daily["avgOrderValue"])
                    / multi["baselineAov"]
                ) * 100
            )

            anomalies.append({
                "id": "anom-aov-drop",
                "severity": (
                    "critical"
                    if drop_pct >= 20
                    else "warning"
                ),
                "title": "Shrinking Average Order Value (AOV)",
                "metric": f"-{drop_pct}% vs 14-day baseline",
                "detail": (
                    f"Day AOV ({format_inr(daily['avgOrderValue'])}) "
                    f"dropped below your 14-day average "
                    f"({format_inr(multi['baselineAov'])})."
                ),
                "recommendation": (
                    "Promote add-on combos or minimum-bill UPI offers "
                    "to increase basket value."
                ),
            })

    # Statistical hourly sales dip detection
    inflow_hours = [
        h for h in daily["hourlySeries"]
        if h["inflow"] > 0
    ]

    if len(inflow_hours) >= 4:
        vals = [h["inflow"] for h in inflow_hours]

        mean_hr = statistics.mean(vals)
        stdev_hr = (
            statistics.stdev(vals)
            if len(vals) > 1
            else 0
        )

        weak_hours = [
            h for h in inflow_hours
            if (
                h["inflow"] < mean_hr * 0.55
                or (
                    stdev_hr > 0
                    and (h["inflow"] - mean_hr) / stdev_hr < -1.2
                )
            )
        ]

        if weak_hours:
            worst = min(
                weak_hours,
                key=lambda h: h["inflow"],
            )

            anomalies.append({
                "id": "anom-slow-hour",
                "severity": "warning",
                "title": (
                    f"Declining Sales Window Around "
                    f"{worst['hourLabel']}"
                ),
                "metric": (
                    f"{format_inr(worst['inflow'])} vs "
                    f"{format_inr(mean_hr)} avg/hr"
                ),
                "detail": (
                    "Statistical analysis identified sharp hourly "
                    "sales dips at "
                    f"{', '.join(h['hourLabel'] for h in weak_hours[:4])}."
                ),
                "recommendation": (
                    f"Launch targeted off-peak flash deals around "
                    f"{worst['hourLabel']} to recover slow-hour revenue."
                ),
            })

    if (
        multi["daysCount"] > 1
        and multi["avgDailyRevenue"] > 0
        and daily["inflowTotal"] < multi["avgDailyRevenue"] * 0.85
    ):
        dip_pct = round(
            (
                (
                    multi["avgDailyRevenue"]
                    - daily["inflowTotal"]
                )
                / multi["avgDailyRevenue"]
            ) * 100
        )

        anomalies.append({
            "id": "anom-rev-dip",
            "severity": "warning",
            "title": "Daily Revenue Below 14-Day Trend",
            "metric": f"-{dip_pct}% vs avg day",
            "detail": (
                f"Inflows ({format_inr(daily['inflowTotal'])}) "
                f"trailed your 14-day daily average "
                f"({format_inr(multi['avgDailyRevenue'])})."
            ),
            "recommendation": (
                "Trigger a repeat-customer offer across "
                "Google Pay and Paytm buyers."
            ),
        })

    return anomalies


def build_cash_flow_advisory(
    daily: dict,
    merchant: dict,
    business_profile: dict = None,
):

    if daily["txnCount"] == 0:
        return None

    target = float(merchant.get("dailyTarget") or 0)

    progress = (
        min(
            150,
            round((daily["inflowTotal"] / target) * 100),
        )
        if target > 0
        else None
    )

    restock = round(daily["inflowTotal"] * 0.4)

    daily_overhead = float(
        (business_profile or {}).get("dailyFixedOverhead") or 0
    )

    true_operating_profit = round(
        daily["netCashFlow"] - daily_overhead,
        2,
    )

    reserve = round(
        max(0.0, daily["netCashFlow"]) * 0.2
    )

    surplus = max(
        0.0,
        daily["netCashFlow"] - reserve,
    )

    recs = []

    if daily_overhead > 0:
        if true_operating_profit >= 0:
            recs.append({
                "title": "Rent & Fixed Overhead Covered",
                "amount": format_inr(true_operating_profit, True),
                "detail": (
                    f"Your daily net cash flow "
                    f"({format_inr(daily['netCashFlow'])}) covers your "
                    f"{format_inr(daily_overhead)}/day fixed rent and "
                    f"overhead, leaving "
                    f"{format_inr(true_operating_profit)} true daily profit."
                ),
                "tag": "Break-Even Healthy",
            })
        else:
            recs.append({
                "title": "Daily Break-Even Gap Alert",
                "amount": format_inr(abs(true_operating_profit)),
                "detail": (
                    f"After factoring in "
                    f"{format_inr(daily_overhead)}/day rent and fixed costs, "
                    f"you need {format_inr(abs(true_operating_profit))} "
                    "more net margin today to break even."
                ),
                "tag": "Break-Even Watch",
            })

    if daily["netCashFlow"] > 0:
        recs.append({
            "title": "Stock Purchase Plan",
            "amount": format_inr(restock),
            "detail": (
                f"Keep 40% of today's "
                f"{format_inr(daily['inflowTotal'])} sales "
                f"({format_inr(restock)}) for purchasing fast-selling "
                f"{merchant.get('category', 'core')} products."
            ),
            "tag": "Business Funds",
        })

        recs.append({
            "title": "Tax & Contingency Buffer",
            "amount": format_inr(reserve),
            "detail": (
                f"Set aside 20% of net cash flow "
                f"({format_inr(reserve)}) for GST and bills, keeping "
                f"{format_inr(surplus)} as free growth surplus."
            ),
            "tag": "Surplus Allocation",
        })

    else:
        recs.append({
            "title": "Liquidity Deficit Watch",
            "amount": format_inr(abs(daily["netCashFlow"])),
            "detail": (
                f"Outflows exceeded inflows by "
                f"{format_inr(abs(daily['netCashFlow']))}. "
                "Pause non-urgent payouts until incoming UPI volume recovers."
            ),
            "tag": "Liquidity Alert",
        })

    if target > 0 and daily["inflowTotal"] < target:
        gap = target - daily["inflowTotal"]

        recs.append({
            "title": "Daily Target Gap Recovery",
            "amount": format_inr(gap),
            "detail": (
                f"You need {format_inr(gap)} more to achieve "
                f"your {format_inr(target)} daily sales target."
            ),
            "tag": "Target Tracking",
        })

    health = (
        "Healthy Surplus"
        if (
            daily["netCashFlow"] > 0
            and daily["expenseRatioPct"] < 55
        )
        else (
            "Tight Margin"
            if daily["netCashFlow"] >= 0
            else "Deficit Watch"
        )
    )

    return {
        "target": target,
        "targetProgressPct": progress,
        "restockBudget": restock,
        "taxAndReserve": reserve,
        "reinvestableSurplus": round(surplus, 2),
        "dailyFixedOverhead": daily_overhead,
        "trueOperatingProfit": true_operating_profit,
        "healthLabel": health,
        "recommendations": recs,
    }


def build_cultural_suggestions(
    merchant: dict,
    daily: dict,
    selected_date: str,
) -> list:

    upcoming = get_upcoming_festivals(selected_date, 3)
    category = merchant.get("category") or "Retail"

    slow_hr = (
        daily["slowestActiveHour"]["hourLabel"]
        if daily.get("slowestActiveHour")
        else None
    )

    gpay_amt = daily["sourceSplit"]["gpayAmount"]
    paytm_amt = daily["sourceSplit"]["paytmAmount"]

    lead_app = (
        "Google Pay"
        if gpay_amt >= paytm_amt
        else "Paytm"
    )

    out = []

    for fest in upcoming:
        tip = fest["actionPlaybook"]

        if slow_hr:
            tip += (
                f" Target your slower {slow_hr} window "
                f"with time-bound {fest['name']} offers."
            )

        tip += (
            f" Highlight instant QR promotions for your leading "
            f"{lead_app} payers while cross-promoting both apps."
        )

        out.append({
            **fest,
            "categoryFocus": f"{category} · {fest['season']}",
            "tailoredTip": tip,
        })

    return out


def build_agent_proposals(
    merchant: dict,
    daily: dict,
    anomalies: list,
    selected_date: str,
) -> list:

    if daily["txnCount"] == 0:
        return []

    upcoming = get_upcoming_festivals(selected_date, 1)
    fest = upcoming[0] if upcoming else None

    slow = daily.get("slowestActiveHour")
    repeat_cnt = len(daily["topCustomers"])

    restock_amt = max(
        500,
        round((daily["inflowTotal"] * 0.3) / 100) * 100,
    )

    top_vendor = (
        daily["topSuppliers"][0]["name"]
        if daily["topSuppliers"]
        else "Primary Stock Supplier"
    )

    return [
        {
            "id": f"prop-offer-{merchant['id']}-{selected_date}",
            "type": "marketing",
            "title": (
                f"Send 10% {fest['name']} offer to top "
                f"{repeat_cnt or 'recent'} GPay & Paytm customer segments"
                if fest
                else "Send 10% loyalty offer to top GPay & Paytm buyers"
            ),
            "rationale": (
                f"Targets your slowest active window "
                f"({slow['hourLabel']} at {format_inr(slow['inflow'])}) "
                "to lift off-peak conversions."
                if slow
                else (
                    f"Engages {daily['sourceSplit']['gpayCount']} GPay "
                    f"and {daily['sourceSplit']['paytmCount']} Paytm payers."
                )
            ),
            "impact": "Estimated 12% to 18% more repeat UPI orders",
            "payload": {
                "channel": "GPay + Paytm Customer List",
                "discount": "10%",
            },
        },
        {
            "id": f"prop-restock-{merchant['id']}-{selected_date}",
            "type": "payout",
            "title": (
                f"Schedule {format_inr(restock_amt)} "
                f"stock purchase transfer to {top_vendor}"
            ),
            "rationale": (
                f"Safely capped at approximately 30% of "
                f"{format_short_date(selected_date)} settled inflows "
                f"({format_inr(daily['inflowTotal'])})."
            ),
            "impact": (
                f"Helps prevent stock shortages ahead of "
                f"{fest['name'] if fest else 'weekend rush'}"
            ),
            "payload": {
                "vendorName": top_vendor,
                "amount": restock_amt,
            },
        },
        {
            "id": f"prop-eod-{merchant['id']}-{selected_date}",
            "type": "report",
            "title": (
                f"Generate and archive daily tax and UPI reconciliation "
                f"for {format_short_date(selected_date)}"
            ),
            "rationale": (
                f"Reconciles {daily['txnCount']} transactions "
                f"({format_inr(daily['sourceSplit']['gpayAmount'])} GPay / "
                f"{format_inr(daily['sourceSplit']['paytmAmount'])} Paytm), "
                f"{daily['failedCount']} failed, and "
                f"{len(anomalies)} flagged issue(s)."
            ),
            "impact": "Instant audit-ready summary",
            "payload": {
                "dateKey": selected_date,
            },
        },
    ]


def generate_summary_report(
    conn,
    merchant: dict,
    period: str,
    selected_date: str,
) -> dict:

    try:
        end_dt = datetime.strptime(
            selected_date[:10],
            "%Y-%m-%d",
        ).date()
    except Exception:
        end_dt = datetime.today().date()

    if period == "weekly":
        start_dt = end_dt - timedelta(days=6)

        heading = (
            f"Weekly Business Activity Summary — "
            f"{start_dt.strftime('%d %b %Y')} to "
            f"{end_dt.strftime('%d %b %Y')}"
        )
    else:
        start_dt = end_dt

        heading = (
            f"Daily Business Activity Summary — "
            f"{end_dt.strftime('%d %b %Y')}"
        )

    rows = conn.execute(
        """
        SELECT *
        FROM transactions
        WHERE merchant_id = ?
        AND date_key BETWEEN ? AND ?
        """,
        (
            merchant["id"],
            start_dt.strftime("%Y-%m-%d"),
            end_dt.strftime("%Y-%m-%d"),
        ),
    ).fetchall()

    inflows = [
        r for r in rows
        if r["status"] == "SUCCESS"
        and r["direction"] == "received"
    ]

    outflows = [
        r for r in rows
        if r["status"] == "SUCCESS"
        and r["direction"] == "sent"
    ]

    failed = [
        r for r in rows
        if r["status"] != "SUCCESS"
    ]

    frauds = [
        r for r in rows
        if r["fraud_flag"] == 1
    ]

    total_in = sum(float(r["amount"]) for r in inflows)
    total_out = sum(float(r["amount"]) for r in outflows)

    net = total_in - total_out

    gpay_total = sum(
        float(r["amount"])
        for r in inflows
        if r["payment_app"] == "Google Pay"
    )

    paytm_total = sum(
        float(r["amount"])
        for r in inflows
        if r["payment_app"] == "Paytm"
    )

    gpay_pct = (
        round((gpay_total / total_in) * 100)
        if total_in > 0
        else 0
    )

    paytm_pct = (
        round((paytm_total / total_in) * 100)
        if total_in > 0
        else 0
    )

    aov = total_in / len(inflows) if inflows else 0

    hr_totals = {}

    for r in inflows:
        hr = int(r["hour"] or 0)

        hr_totals[hr] = (
            hr_totals.get(hr, 0.0)
            + float(r["amount"])
        )

    if hr_totals:
        top_hr = max(
            hr_totals,
            key=hr_totals.get,
        )

        top_hr_label = hour_label(top_hr)
        top_hr_amt = hr_totals[top_hr]

    else:
        top_hr_label = "N/A"
        top_hr_amt = 0.0

    text = "\n".join([
        "==============================================",
        "TRADECOMPANION BUSINESS INTELLIGENCE REPORT",
        "==============================================",
        f"Business: {merchant['businessName']} ({merchant['category']})",
        f"UPI ID:   {merchant['upiId']}",
        f"Period:   {heading}",
        "----------------------------------------------",
        "FINANCIAL OVERVIEW (SETTLED UPI)",
        f"• Total Revenue (Inflows):   {format_inr(total_in)} ({len(inflows)} payments)",
        f"• Total Payouts (Outflows):  {format_inr(total_out)} ({len(outflows)} payouts)",
        f"• Net Cash Flow:             {format_inr(net, show_sign=True)}",
        f"• Average Order Value (AOV): {format_inr(aov)}",
        "----------------------------------------------",
        "UPI PAYMENT APP SPLIT (RECEIVED)",
        f"• Google Pay (GPay):         {format_inr(gpay_total)} ({gpay_pct}%)",
        f"• Paytm:                     {format_inr(paytm_total)} ({paytm_pct}%)",
        "----------------------------------------------",
        "RISK & PERFORMANCE HIGHLIGHTS",
        f"• Top-Performing Hour:       {top_hr_label}" + (
            f" ({format_inr(top_hr_amt)})"
            if top_hr_amt
            else ""
        ),
        f"• Failed UPI Attempts:       {len(failed)}",
        f"• Fraud-Flagged Alerts:      {len(frauds)}",
        f"• Total Transactions Logged: {len(rows)}",
        "==============================================",
        "Generated by TradeCompanion Analytics Engine",
    ])

    return {
        "heading": heading,
        "totalInflow": round(total_in, 2),
        "totalOutflow": round(total_out, 2),
        "netCashFlow": round(net, 2),
        "gpayTotal": round(gpay_total, 2),
        "paytmTotal": round(paytm_total, 2),
        "gpayPct": gpay_pct,
        "paytmPct": paytm_pct,
        "topHourLabel": top_hr_label,
        "topHourAmt": round(top_hr_amt, 2),
        "aov": round(aov, 2),
        "txnCount": len(rows),
        "text": text,
    }


def answer_business_question(
    conn,
    merchant: dict,
    question: str,
    selected_date: str,
) -> str:

    """Local business assistant grounded in live SQLite analytics."""

    dash = compute_merchant_dashboard(
        conn,
        merchant,
        selected_date,
    )

    d = dash["dailyMetrics"]
    multi = dash["multiDayTrends"]
    anomalies = dash["anomalies"]
    advisory = dash["advisory"]

    yr = get_merchant_full_year_stats(
        conn,
        merchant["id"],
    )

    date_label = format_short_date(
        dash["selectedDate"]
    )

    q = (question or "").strip().lower()

    if d["txnCount"] == 0 and yr["totalRows"] == 0:
        return (
            f"No transactions are loaded for "
            f"**{merchant['businessName']}** yet. "
            "Upload a dataset or record live UPI payments "
            "to query your real data."
        )

    if any(
        k in q
        for k in ("fraud", "fail", "suspicious", "security", "error")
    ):

        yr_fail_pct = round(
            (yr["failedRows"] / max(1, yr["totalRows"])) * 100,
            1,
        )

        return "\n".join([
            f"**Security & UPI Settlement Analysis — {merchant['businessName']} ({date_label}):**",
            f"• **Fraud-Flagged Attempts (Day):** {d['fraudCount']}",
            f"• **Failed UPI Attempts (Day):** {d['failedCount']} of {d['txnCount']} ({d['failedRatePct']}% failure rate)",
            "",
            f"**Full-Year Transaction Audit ({yr['totalRows']:,} rows):**",
            f"• Total Fraud Flags: **{yr['fraudRows']}**",
            f"• Total Failed UPIs: **{yr['failedRows']:,}** ({yr_fail_pct}%)",
        ])

    if any(
        k in q
        for k in ("paytm", "gpay", "google pay", "split", "channel", "app")
    ):

        g = d["sourceSplit"]["gpayAmount"]
        p = d["sourceSplit"]["paytmAmount"]

        leader = "Google Pay" if g >= p else "Paytm"

        yr_tot = yr["gpayTotal"] + yr["paytmTotal"]

        yr_gp = (
            round((yr["gpayTotal"] / yr_tot) * 100)
            if yr_tot > 0
            else 0
        )

        return "\n".join([
            f"**UPI App Volume Split — {date_label}:**",
            f"• **Google Pay:** {format_inr(g)} ({d['sourceSplit']['gpayCount']} txns · **{d['sourceSplit']['gpaySharePct']}%**)",
            f"• **Paytm:** {format_inr(p)} ({d['sourceSplit']['paytmCount']} txns · **{d['sourceSplit']['paytmSharePct']}%**)",
            f"• **Leading App:** {leader} leads by {format_inr(abs(g - p))}.",
            "",
            f"**Full-Year UPI Channel Split:** Google Pay **{yr_gp}%** ({format_inr(yr['gpayTotal'])}) vs Paytm **{100 - yr_gp}%** ({format_inr(yr['paytmTotal'])}).",
        ])

    if any(
        k in q
        for k in ("year", "2024", "annual", "overall", "all rows")
    ):

        return "\n".join([
            f"**Full-Year 2024 Summary — {merchant['businessName']} (Transaction Analysis):**",
            f"• **Total Rows Analyzed:** {yr['totalRows']:,} across {yr['daysCovered']} days",
            f"• **Settled Inflows:** {format_inr(yr['inflowTotal'])} (Avg **{format_inr(yr['avgDailyInflow'])}/day**)",
            f"• **Settled Outflows:** {format_inr(yr['outflowTotal'])}",
            f"• **Net Cash Flow:** {format_inr(yr['inflowTotal'] - yr['outflowTotal'], show_sign=True)}",
            f"• **Risk Signals:** {yr['failedRows']:,} failed · {yr['fraudRows']} fraud alerts",
        ])

    if any(
        k in q
        for k in ("drop", "slow", "afternoon", "peak", "hour", "why", "anomal", "problem")
    ):

        aft = sum(
            h["inflow"]
            for h in d["hourlySeries"]
            if 12 <= h["hour"] <= 16
        )

        eve = sum(
            h["inflow"]
            for h in d["hourlySeries"]
            if 17 <= h["hour"] <= 22
        )

        anom_lines = (
            "\n".join(
                f"• **{a['title']}** ({a['metric']}): {a['detail']}"
                for a in anomalies
            )
            if anomalies
            else f"• No critical anomalies flagged on {date_label}."
        )

        pk = (
            f"{d['peakHour']['hourLabel']} "
            f"({format_inr(d['peakHour']['inflow'])})"
            if d["peakHour"]
            else "None"
        )

        sl = (
            f"{d['slowestActiveHour']['hourLabel']} "
            f"({format_inr(d['slowestActiveHour']['inflow'])})"
            if d["slowestActiveHour"]
            else "None"
        )

        return "\n".join([
            f"**Hourly & Anomaly Diagnosis — {date_label}:**",
            f"• **Peak Hour:** {pk}",
            f"• **Slowest Active Hour:** {sl}",
            f"• **Afternoon (12–4 PM) vs Evening (5–10 PM):** {format_inr(aft)} vs {format_inr(eve)}",
            f"• **Day AOV vs 14-Day Baseline:** {format_inr(d['avgOrderValue'])} vs {format_inr(multi['baselineAov'])}",
            "",
            "**Detected Anomalies:**",
            anom_lines,
        ])

    if any(
        k in q
        for k in (
            "festival",
            "stock",
            "season",
            "prepare",
            "boost",
            "grow",
            "offer",
            "diwali",
            "ugadi",
            "navratri",
        )
    ):

        fest = (
            dash["culturalSuggestions"][0]
            if dash["culturalSuggestions"]
            else None
        )

        restock = (
            advisory["restockBudget"]
            if advisory
            else round(d["inflowTotal"] * 0.4)
        )

        if not fest:
            return (
                f"Set aside **{format_inr(restock)}** "
                f"for fast-selling **{merchant['category']}** products."
            )

        return "\n".join([
            f"**Festival & Seasonal Business Plan — {merchant['category']}:**",
            f"• **Upcoming Occasion:** **{fest['name']}** ({fest['targetDateLabel']}, ~{fest['daysAway']} days away · {fest['season']})",
            f"• **Key Demand Drivers:** {', '.join(fest['demandDrivers'])}",
            f"• **Stock Purchase Budget:** **{format_inr(restock)}** (40% of {date_label} inflows)",
            f"• **Tailored Playbook:** {fest['tailoredTip']}",
        ])

    if any(
        k in q
        for k in ("cash", "profit", "outflow", "expense", "net", "budget", "target", "surplus")
    ):

        return "\n".join([
            f"**Cash Flow & Financial Advisory — {date_label}:**",
            f"• **Settled Inflows:** {format_inr(d['inflowTotal'])} ({d['inflowCount']} payments)",
            f"• **Settled Outflows:** {format_inr(d['outflowTotal'])} ({d['outflowCount']} payouts · {d['expenseRatioPct']}% ratio)",
            f"• **Net Cash Flow:** **{format_inr(d['netCashFlow'], show_sign=True)}** ({advisory['healthLabel'] if advisory else 'Active'})",
            (
                f"• **Stock Purchase Budget:** "
                f"{format_inr(advisory['restockBudget'])} · "
                f"**Reserve:** {format_inr(advisory['taxAndReserve'])} · "
                f"**Free Surplus:** {format_inr(advisory['reinvestableSurplus'])}"
                if advisory
                else ""
            ),
        ])

    if any(
        k in q
        for k in ("trend", "week", "compare", "best", "worst", "aov", "average")
    ):

        series = multi["series"]

        best = (
            max(series, key=lambda x: x["inflow"])
            if series
            else None
        )

        low = (
            min(series, key=lambda x: x["inflow"])
            if series
            else None
        )

        return "\n".join([
            f"**14-Day Trend Comparison ({multi['daysCount']} days):**",
            f"• **{date_label} Revenue:** {format_inr(d['inflowTotal'])} vs **{format_inr(multi['avgDailyRevenue'])}** daily avg",
            f"• **AOV:** {format_inr(d['avgOrderValue'])} vs **{format_inr(multi['baselineAov'])}** baseline",
            f"• **Best Day:** {best['label']} ({format_inr(best['inflow'])})" if best else "",
            f"• **Slowest Day:** {low['label']} ({format_inr(low['inflow'])})" if low else "",
        ])

    pk = (
        f"{d['peakHour']['hourLabel']} "
        f"({format_inr(d['peakHour']['inflow'])})"
        if d["peakHour"]
        else "None"
    )

    return "\n".join([
        f"**{merchant['businessName']} — {date_label} Executive Snapshot:**",
        f"• **Revenue:** {format_inr(d['inflowTotal'])} ({d['inflowCount']} settled · AOV {format_inr(d['avgOrderValue'])})",
        f"• **Outflows:** {format_inr(d['outflowTotal'])} ({d['expenseRatioPct']}% ratio) · **Net:** {format_inr(d['netCashFlow'], show_sign=True)}",
        f"• **UPI Split:** Google Pay **{d['sourceSplit']['gpaySharePct']}%** ({format_inr(d['sourceSplit']['gpayAmount'])}) · Paytm **{d['sourceSplit']['paytmSharePct']}%** ({format_inr(d['sourceSplit']['paytmAmount'])})",
        f"• **Peak Hour:** {pk} · **Alerts:** {d['failedCount']} failed, {d['fraudCount']} fraud, {len(anomalies)} anomalies",
        "",
        "Ask about **Paytm vs GPay**, **sales drops**, **fraud/failed transactions**, **cash flow**, **14-day trends**, **full-year totals**, or **festival stock preparation**!",
    ])
