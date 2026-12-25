import { formatINR, formatShortDate, toLocalDateKey } from './formatters';
import { getUpcomingFestivals } from '../data/festivals';

/**
 * Pure Analytics Engine — computes strictly from the merchant's actual transactions.
 * Produces clean empty metrics when no dataset/transactions exist.
 */

export function getAvailableDates(transactions = []) {
  const set = new Set();
  transactions.forEach((t) => {
    if (t.status && t.status !== 'SUCCESS') return;
    const key = toLocalDateKey(t.timestamp);
    if (key) set.add(key);
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a)); // newest first
}

export function computeDailyMetrics(transactions = [], dateKey = '') {
  const dayTxns = dateKey
    ? transactions.filter((t) => toLocalDateKey(t.timestamp) === dateKey)
    : [];

  let inflowTotal = 0;
  let outflowTotal = 0;
  let inflowCount = 0;
  let outflowCount = 0;
  let failedCount = 0;
  let fraudCount = 0;

  let gpayAmount = 0;
  let gpayCount = 0;
  let paytmAmount = 0;
  let paytmCount = 0;
  let otherAmount = 0;
  let otherCount = 0;

  const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    hourLabel:
      hour === 0
        ? '12 AM'
        : hour < 12
          ? `${hour} AM`
          : hour === 12
            ? '12 PM'
            : `${hour - 12} PM`,
    inflow: 0,
    outflow: 0,
    net: 0,
    count: 0,
    inflowCount: 0,
    gpay: 0,
    paytm: 0,
  }));

  const partyTotals = new Map();

  dayTxns.forEach((t) => {
    if (t.fraudFlag) fraudCount += 1;
    if (t.status && t.status !== 'SUCCESS') {
      failedCount += 1;
      return; // Exclude failed UPI attempts from settled cash flow totals
    }

    const amt = Number(t.amount) || 0;
    const dt = new Date(t.timestamp);
    const hr = Number.isNaN(dt.getTime()) ? 12 : dt.getHours();
    const bucket = hourBuckets[hr];
    bucket.count += 1;

    if (t.direction === 'received') {
      inflowTotal += amt;
      inflowCount += 1;
      bucket.inflow += amt;
      bucket.inflowCount += 1;

      if (t.paymentApp === 'Google Pay') {
        gpayAmount += amt;
        gpayCount += 1;
        bucket.gpay += amt;
      } else if (t.paymentApp === 'Paytm') {
        paytmAmount += amt;
        paytmCount += 1;
        bucket.paytm += amt;
      } else {
        otherAmount += amt;
        otherCount += 1;
      }
    } else {
      outflowTotal += amt;
      outflowCount += 1;
      bucket.outflow += amt;
    }

    bucket.net = bucket.inflow - bucket.outflow;

    const pKey = `${t.direction}::${t.counterparty}`;
    const existing = partyTotals.get(pKey) || {
      name: t.counterparty,
      upiId: t.upiId,
      direction: t.direction,
      total: 0,
      count: 0,
      apps: new Set(),
    };
    existing.total += amt;
    existing.count += 1;
    existing.apps.add(t.paymentApp);
    partyTotals.set(pKey, existing);
  });

  // Keep a clean active window around business hours (min 8AM..9PM expanded if earlier/later txns exist)
  const activeHours = hourBuckets.filter((b) => b.count > 0);
  let startHr = 8;
  let endHr = 21;
  if (activeHours.length > 0) {
    startHr = Math.min(startHr, activeHours[0].hour);
    endHr = Math.max(endHr, activeHours[activeHours.length - 1].hour);
  }
  const hourlySeries = hourBuckets.slice(startHr, endHr + 1);

  const inflowHours = hourlySeries.filter((b) => b.inflow > 0);
  const peakHour =
    inflowHours.length > 0
      ? inflowHours.reduce((best, cur) => (cur.inflow > best.inflow ? cur : best), inflowHours[0])
      : null;
  const slowestActiveHour =
    inflowHours.length > 1
      ? inflowHours.reduce((low, cur) => (cur.inflow < low.inflow ? cur : low), inflowHours[0])
      : null;

  const totalSourceVolume = gpayAmount + paytmAmount + otherAmount;
  const gpaySharePct = totalSourceVolume > 0 ? Math.round((gpayAmount / totalSourceVolume) * 100) : 0;
  const paytmSharePct = totalSourceVolume > 0 ? Math.round((paytmAmount / totalSourceVolume) * 100) : 0;
  const otherSharePct = totalSourceVolume > 0 ? Math.max(0, 100 - gpaySharePct - paytmSharePct) : 0;

  const avgOrderValue = inflowCount > 0 ? inflowTotal / inflowCount : 0;
  const netCashFlow = inflowTotal - outflowTotal;
  const expenseRatioPct = inflowTotal > 0 ? Math.round((outflowTotal / inflowTotal) * 100) : 0;

  const topCustomers = Array.from(partyTotals.values())
    .filter((p) => p.direction === 'received')
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((p) => ({ ...p, apps: Array.from(p.apps) }));

  const topSuppliers = Array.from(partyTotals.values())
    .filter((p) => p.direction === 'sent')
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((p) => ({ ...p, apps: Array.from(p.apps) }));

  return {
    dateKey,
    transactions: dayTxns,
    txnCount: dayTxns.length,
    failedCount,
    failedRatePct: dayTxns.length > 0 ? Math.round((failedCount / dayTxns.length) * 100) : 0,
    fraudCount,
    inflowTotal,
    outflowTotal,
    netCashFlow,
    inflowCount,
    outflowCount,
    avgOrderValue,
    expenseRatioPct,
    hourlySeries,
    peakHour,
    slowestActiveHour,
    sourceSplit: {
      gpayAmount,
      gpayCount,
      gpaySharePct,
      paytmAmount,
      paytmCount,
      paytmSharePct,
      otherAmount,
      otherCount,
      otherSharePct,
    },
    topCustomers,
    topSuppliers,
  };
}

export function computeMultiDayTrends(transactions = []) {
  const byDate = new Map();

  transactions.forEach((t) => {
    if (t.status && t.status !== 'SUCCESS') return;
    const key = toLocalDateKey(t.timestamp);
    if (!key) return;
    if (!byDate.has(key)) {
      byDate.set(key, {
        date: key,
        label: new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        inflow: 0,
        outflow: 0,
        net: 0,
        count: 0,
        inflowCount: 0,
        gpay: 0,
        paytm: 0,
      });
    }
    const row = byDate.get(key);
    const amt = Number(t.amount) || 0;
    row.count += 1;
    if (t.direction === 'received') {
      row.inflow += amt;
      row.inflowCount += 1;
      if (t.paymentApp === 'Google Pay') row.gpay += amt;
      else if (t.paymentApp === 'Paytm') row.paytm += amt;
    } else {
      row.outflow += amt;
    }
    row.net = row.inflow - row.outflow;
  });

  const series = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      aov: d.inflowCount > 0 ? Math.round(d.inflow / d.inflowCount) : 0,
    }));

  const daysCount = series.length;
  const totalInflow = series.reduce((s, d) => s + d.inflow, 0);
  const totalOutflow = series.reduce((s, d) => s + d.outflow, 0);
  const totalInflowCount = series.reduce((s, d) => s + d.inflowCount, 0);
  const avgDailyRevenue = daysCount > 0 ? totalInflow / daysCount : 0;
  const baselineAov = totalInflowCount > 0 ? totalInflow / totalInflowCount : 0;

  return {
    series,
    daysCount,
    totalInflow,
    totalOutflow,
    totalNet: totalInflow - totalOutflow,
    avgDailyRevenue,
    baselineAov,
  };
}

export function detectAnomalies(dailyMetrics, multiDayTrends) {
  const anomalies = [];
  if (!dailyMetrics || dailyMetrics.txnCount === 0) return anomalies;

  // 0A. Real Fraud Flag Alerts from Dataset
  if (dailyMetrics.fraudCount > 0) {
    anomalies.push({
      id: 'anom-fraud-flag',
      severity: 'critical',
      title: 'Suspicious / Fraud-Flagged UPI Transaction',
      metric: `${dailyMetrics.fraudCount} flagged txn${dailyMetrics.fraudCount > 1 ? 's' : ''}`,
      detail: `Your dataset flagged ${dailyMetrics.fraudCount} potentially fraudulent UPI attempt(s) on this date.`,
      recommendation: 'Verify UTR settlement in bank statement and double-check high-value counter receipts.',
    });
  }

  // 0B. Elevated UPI Failure Rate
  if (dailyMetrics.failedCount > 0 && dailyMetrics.failedRatePct >= 5) {
    anomalies.push({
      id: 'anom-failed-rate',
      severity: dailyMetrics.failedRatePct >= 10 ? 'critical' : 'warning',
      title: 'Elevated UPI Transaction Failure Rate',
      metric: `${dailyMetrics.failedRatePct}% failed (${dailyMetrics.failedCount})`,
      detail: `${dailyMetrics.failedCount} of ${dailyMetrics.txnCount} UPI attempts failed on this date due to network/bank timeouts.`,
      recommendation: 'Keep a backup PSP QR (both GPay & Paytm) at the billing counter to recover failed scans.',
    });
  }

  // 1. High Expense / Outflow Ratio
  if (dailyMetrics.inflowTotal > 0 && dailyMetrics.expenseRatioPct >= 60) {
    anomalies.push({
      id: 'anom-expense-ratio',
      severity: dailyMetrics.expenseRatioPct >= 85 ? 'critical' : 'warning',
      title: 'High Outflow-to-Inflow Ratio',
      metric: `${dailyMetrics.expenseRatioPct}% expense ratio`,
      detail: `Outflows (${formatINR(dailyMetrics.outflowTotal)}) consumed ${dailyMetrics.expenseRatioPct}% of daily inflows (${formatINR(dailyMetrics.inflowTotal)}).`,
      recommendation: 'Review supplier payout timing or split large restock transfers across two settlement days.',
    });
  } else if (dailyMetrics.inflowTotal === 0 && dailyMetrics.outflowTotal > 0) {
    anomalies.push({
      id: 'anom-zero-inflow',
      severity: 'critical',
      title: 'Outflows Recorded Without Sales Inflow',
      metric: `${formatINR(dailyMetrics.outflowTotal)} net outflow`,
      detail: 'Expenses were recorded on this date with zero incoming UPI sales.',
      recommendation: 'Confirm whether customer UPI payments are pending import or if the store was closed for restocking.',
    });
  }

  // 2. Shrinking Average Order Value vs Multi-Day Baseline
  if (
    multiDayTrends.daysCount > 1 &&
    multiDayTrends.baselineAov > 0 &&
    dailyMetrics.avgOrderValue > 0 &&
    dailyMetrics.avgOrderValue < multiDayTrends.baselineAov * 0.88
  ) {
    const dropPct = Math.round(
      ((multiDayTrends.baselineAov - dailyMetrics.avgOrderValue) / multiDayTrends.baselineAov) * 100
    );
    anomalies.push({
      id: 'anom-aov-drop',
      severity: dropPct >= 22 ? 'critical' : 'warning',
      title: 'Shrinking Average Order Value (AOV)',
      metric: `-${dropPct}% vs baseline`,
      detail: `Day AOV (${formatINR(dailyMetrics.avgOrderValue)}) fell below your multi-day average (${formatINR(multiDayTrends.baselineAov)}).`,
      recommendation: 'Introduce add-on combos or minimum-bill UPI incentives to lift basket size.',
    });
  }

  // 3. Declining Sales Hours (sharp mid-day / consecutive dip)
  const inflowHours = dailyMetrics.hourlySeries.filter((h) => h.inflow > 0);
  if (inflowHours.length >= 3) {
    const avgHourly = inflowHours.reduce((s, h) => s + h.inflow, 0) / inflowHours.length;
    const weakHours = inflowHours.filter((h) => h.inflow < avgHourly * 0.55);
    if (weakHours.length > 0) {
      const worst = weakHours.reduce((a, b) => (a.inflow < b.inflow ? a : b));
      anomalies.push({
        id: 'anom-slow-hour',
        severity: 'warning',
        title: `Declining Sales Window Around ${worst.hourLabel}`,
        metric: `${formatINR(worst.inflow)} vs ${formatINR(avgHourly)} avg/hr`,
        detail: `Revenue dipped more than 45% below the active hourly average during ${weakHours.map((h) => h.hourLabel).join(', ')}.`,
        recommendation: `Trigger targeted off-peak flash deals between ${worst.hourLabel} to smooth hourly cash flow.`,
      });
    }
  }

  // 4. Daily Revenue vs Multi-Day Average
  if (
    multiDayTrends.daysCount > 1 &&
    multiDayTrends.avgDailyRevenue > 0 &&
    dailyMetrics.inflowTotal < multiDayTrends.avgDailyRevenue * 0.82
  ) {
    const dipPct = Math.round(
      ((multiDayTrends.avgDailyRevenue - dailyMetrics.inflowTotal) / multiDayTrends.avgDailyRevenue) * 100
    );
    anomalies.push({
      id: 'anom-rev-dip',
      severity: 'warning',
      title: 'Revenue Below Multi-Day Trend',
      metric: `-${dipPct}% vs avg day`,
      detail: `Selected day revenue (${formatINR(dailyMetrics.inflowTotal)}) trails your ${multiDayTrends.daysCount}-day average (${formatINR(multiDayTrends.avgDailyRevenue)}).`,
      recommendation: 'Check customer repeat rate and send a re-engagement offer to frequent GPay/Paytm buyers.',
    });
  }

  // 5. Payment Channel Imbalance
  const { gpaySharePct, paytmSharePct } = dailyMetrics.sourceSplit;
  if (dailyMetrics.inflowCount >= 4 && (gpaySharePct >= 85 || paytmSharePct >= 85)) {
    const dominant = gpaySharePct >= 85 ? 'Google Pay' : 'Paytm';
    const other = dominant === 'Google Pay' ? 'Paytm' : 'Google Pay';
    anomalies.push({
      id: 'anom-channel-skew',
      severity: 'info',
      title: `Heavy ${dominant} Concentration`,
      metric: `${Math.max(gpaySharePct, paytmSharePct)}% via ${dominant}`,
      detail: `Most incoming UPI volume arrived through ${dominant}, with minimal volume on ${other}.`,
      recommendation: `Display interoperable UPI QR signage clearly supporting both Google Pay and ${other}.`,
    });
  }

  return anomalies;
}

export function generateCashFlowAdvisory(dailyMetrics, multiDayTrends, merchant) {
  if (!dailyMetrics || dailyMetrics.txnCount === 0) {
    return null;
  }

  const target = Number(merchant?.dailyTarget) || 0;
  const targetProgressPct =
    target > 0 ? Math.min(150, Math.round((dailyMetrics.inflowTotal / target) * 100)) : null;

  const restockBudget = Math.round(dailyMetrics.inflowTotal * 0.4);
  const taxAndReserve = Math.round(Math.max(0, dailyMetrics.netCashFlow) * 0.2);
  const reinvestableSurplus = Math.max(0, dailyMetrics.netCashFlow - taxAndReserve);

  const recommendations = [];

  if (dailyMetrics.netCashFlow > 0) {
    recommendations.push({
      title: 'Business Restock Allocation',
      amount: formatINR(restockBudget),
      detail: `Set aside ~40% of today's ${formatINR(dailyMetrics.inflowTotal)} inflow (${formatINR(restockBudget)}) for purchasing fast-selling products.`,
      tag: 'Working Capital',
    });
    recommendations.push({
      title: 'Tax & Contingency Buffer',
      amount: formatINR(taxAndReserve),
      detail: `Park 20% of net cash flow (${formatINR(taxAndReserve)}) in a liquid reserve for GST/utility dues, leaving ${formatINR(reinvestableSurplus)} free surplus.`,
      tag: 'Surplus Allocation',
    });
  } else {
    recommendations.push({
      title: 'Tighten Short-Term Outflows',
      amount: formatINR(Math.abs(dailyMetrics.netCashFlow)),
      detail: `Net cash flow is negative by ${formatINR(Math.abs(dailyMetrics.netCashFlow))}. Defer discretionary vendor payouts until incoming UPI collections recover.`,
      tag: 'Liquidity Alert',
    });
  }

  if (target > 0 && dailyMetrics.inflowTotal < target) {
    recommendations.push({
      title: 'Daily Target Gap Recovery',
      amount: formatINR(target - dailyMetrics.inflowTotal),
      detail: `You need ${formatINR(target - dailyMetrics.inflowTotal)} more to hit your ${formatINR(target)} daily float target. Focus on evening upsells.`,
      tag: 'Target Tracking',
    });
  }

  return {
    target,
    targetProgressPct,
    restockBudget,
    taxAndReserve,
    reinvestableSurplus,
    healthLabel:
      dailyMetrics.netCashFlow > 0 && dailyMetrics.expenseRatioPct < 60
        ? 'Healthy Surplus'
        : dailyMetrics.netCashFlow >= 0
          ? 'Tight Margin'
          : 'Deficit Watch',
    recommendations,
  };
}

export function generateCulturalSuggestions(merchant, dailyMetrics, selectedDate) {
  const upcoming = getUpcomingFestivals(selectedDate, 3);
  const category = merchant?.category || 'Retail';

  return upcoming.map((fest) => {
    let tailoredTip = fest.actionPlaybook;
    if (dailyMetrics?.slowestActiveHour) {
      tailoredTip += ` Target your slower ${dailyMetrics.slowestActiveHour.hourLabel} window with time-bound ${fest.name} offers.`;
    }
    if (dailyMetrics?.sourceSplit?.paytmCount > 0 && dailyMetrics?.sourceSplit?.gpayCount > 0) {
      const topApp =
        dailyMetrics.sourceSplit.gpayAmount >= dailyMetrics.sourceSplit.paytmAmount
          ? 'Google Pay'
          : 'Paytm';
      tailoredTip += ` Highlight instant QR rewards for your leading ${topApp} audience while cross-promoting both apps.`;
    }

    return {
      ...fest,
      categoryFocus: `${category} · ${fest.season}`,
      tailoredTip,
    };
  });
}

export function generateAgentProposals(merchant, dailyMetrics, anomalies, selectedDate) {
  if (!dailyMetrics || dailyMetrics.txnCount === 0) return [];

  const upcoming = getUpcomingFestivals(selectedDate, 1)[0];
  const proposals = [];

  // 1. Repeat Customer Festival / Off-peak Campaign
  const repeatCount = dailyMetrics.topCustomers.length;
  proposals.push({
    id: `prop-offer-${selectedDate}`,
    type: 'marketing',
    title: upcoming
      ? `Send 10% ${upcoming.name} offer to ${repeatCount || 'recent'} GPay & Paytm customers`
      : `Send 10% loyalty offer to top GPay & Paytm buyers`,
    rationale: dailyMetrics.slowestActiveHour
      ? `Boosts conversion during slow ${dailyMetrics.slowestActiveHour.hourLabel} hours where revenue dropped to ${formatINR(dailyMetrics.slowestActiveHour.inflow)}.`
      : `Rewards repeat UPI payers (${dailyMetrics.sourceSplit.gpayCount} GPay, ${dailyMetrics.sourceSplit.paytmCount} Paytm txns) to increase order frequency.`,
    impact: `Est. +12% to +18% repeat UPI orders`,
    payload: {
      channel: 'GPay + Paytm Customer List',
      discount: '10%',
    },
  });

  // 2. Smart Vendor Restock Transfer (grounded in actual cash flow)
  const suggestedRestock = Math.max(500, Math.round((dailyMetrics.inflowTotal * 0.3) / 100) * 100);
  const topVendor = dailyMetrics.topSuppliers[0]?.name || 'Primary Inventory Supplier';
  proposals.push({
    id: `prop-restock-${selectedDate}`,
    type: 'payout',
    title: `Schedule ${formatINR(suggestedRestock)} restock transfer to ${topVendor}`,
    rationale: `Allocated safely at ~30% of ${formatShortDate(selectedDate)} inflows (${formatINR(dailyMetrics.inflowTotal)}) without straining net liquidity.`,
    impact: `Prevents stockouts ahead of ${upcoming ? upcoming.name : 'weekend rush'}`,
    payload: {
      vendorName: topVendor,
      amount: suggestedRestock,
    },
  });

  // 3. Automated End-of-Day Financial & Tax Summary
  proposals.push({
    id: `prop-eod-${selectedDate}`,
    type: 'report',
    title: `Generate & archive EOD tax & UPI reconciliation for ${formatShortDate(selectedDate)}`,
    rationale: `Reconciles ${dailyMetrics.txnCount} transactions (${formatINR(dailyMetrics.sourceSplit.gpayAmount)} GPay / ${formatINR(dailyMetrics.sourceSplit.paytmAmount)} Paytm) and flags ${anomalies.length} anomaly item(s).`,
    impact: `Instant audit-ready summary`,
    payload: {
      dateKey: selectedDate,
    },
  });

  return proposals;
}

export function buildSummaryReport(period, merchant, transactions, selectedDate) {
  const businessName = merchant?.businessName || 'Merchant';
  const category = merchant?.category || 'Business';

  let filtered = [];
  let heading = '';

  if (period === 'daily') {
    filtered = transactions.filter((t) => toLocalDateKey(t.timestamp) === selectedDate);
    heading = `Daily Business Activity Summary — ${formatShortDate(selectedDate)}`;
  } else {
    // 7-day window ending on selectedDate
    const end = selectedDate ? new Date(`${selectedDate}T23:59:59`) : new Date();
    const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    filtered = transactions.filter((t) => {
      const dt = new Date(t.timestamp);
      return dt >= start && dt <= end;
    });
    heading = `Weekly Business Activity Summary — ${formatShortDate(toLocalDateKey(start))} to ${formatShortDate(selectedDate)}`;
  }

  const inflows = filtered.filter((t) => t.direction === 'received');
  const outflows = filtered.filter((t) => t.direction === 'sent');
  const totalInflow = inflows.reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalOutflow = outflows.reduce((s, t) => s + Number(t.amount || 0), 0);
  const netCashFlow = totalInflow - totalOutflow;

  const gpayTotal = inflows
    .filter((t) => t.paymentApp === 'Google Pay')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const paytmTotal = inflows
    .filter((t) => t.paymentApp === 'Paytm')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const gpayPct = totalInflow > 0 ? Math.round((gpayTotal / totalInflow) * 100) : 0;
  const paytmPct = totalInflow > 0 ? Math.round((paytmTotal / totalInflow) * 100) : 0;

  const daily = computeDailyMetrics(filtered, period === 'daily' ? selectedDate : '');
  const hourMap = new Map();
  inflows.forEach((t) => {
    const h = new Date(t.timestamp).getHours();
    hourMap.set(h, (hourMap.get(h) || 0) + Number(t.amount || 0));
  });
  let topHourLabel = 'N/A';
  let topHourAmt = 0;
  hourMap.forEach((amt, h) => {
    if (amt > topHourAmt) {
      topHourAmt = amt;
      topHourLabel = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;
    }
  });

  const aov = inflows.length > 0 ? totalInflow / inflows.length : 0;

  const text = [
    `==============================================`,
    `TRADECOMPANION BUSINESS INTELLIGENCE REPORT`,
    `==============================================`,
    `Business: ${businessName} (${category})`,
    `UPI ID:   ${merchant?.upiId || '—'}`,
    `Period:   ${heading}`,
    `----------------------------------------------`,
    `FINANCIAL OVERVIEW`,
    `• Total Revenue (Inflows):   ${formatINR(totalInflow)} (${inflows.length} payments)`,
    `• Total Payouts (Outflows):  ${formatINR(totalOutflow)} (${outflows.length} payouts)`,
    `• Net Cash Flow:             ${formatINR(netCashFlow, { showSign: true })}`,
    `• Average Order Value (AOV): ${formatINR(aov)}`,
    `----------------------------------------------`,
    `UPI PAYMENT APP SPLIT (RECEIVED)`,
    `• Google Pay (GPay):         ${formatINR(gpayTotal)} (${gpayPct}%)`,
    `• Paytm:                     ${formatINR(paytmTotal)} (${paytmPct}%)`,
    `----------------------------------------------`,
    `PERFORMANCE HIGHLIGHTS`,
    `• Top-Performing Hour:       ${topHourLabel}${topHourAmt ? ` (${formatINR(topHourAmt)})` : ''}`,
    `• Total Transactions Logged: ${filtered.length}`,
    `==============================================`,
    `Generated by TradeCompanion AI`,
  ].join('\n');

  return {
    heading,
    totalInflow,
    totalOutflow,
    netCashFlow,
    gpayTotal,
    paytmTotal,
    gpayPct,
    paytmPct,
    topHourLabel,
    topHourAmt,
    aov,
    txnCount: filtered.length,
    text,
    daily,
  };
}
