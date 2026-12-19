import { formatINR, formatShortDate } from './formatters';
import { getUpcomingFestivals } from '../data/festivals';

/**
 * Built-in Zero-API-Key Data-Grounded Business Intelligence Engine.
 * Answers natural-language merchant questions strictly from the loaded dataset
 * (upi_transactions_2024.csv + live session payments) with zero external API keys required.
 */

export function buildMerchantContext({
  merchant,
  selectedDate,
  dailyMetrics,
  multiDayTrends,
  anomalies,
  advisory,
}) {
  const upcomingFestivals = getUpcomingFestivals(selectedDate, 3).map((f) => ({
    name: f.name,
    date: f.targetDateLabel,
    daysAway: f.daysAway,
    season: f.season,
    demandDrivers: f.demandDrivers,
    actionPlaybook: f.actionPlaybook,
  }));

  const hourlyBreakdown = dailyMetrics
    ? dailyMetrics.hourlySeries
        .filter((h) => h.inflow > 0 || h.outflow > 0)
        .map((h) => ({
          hour: h.hour,
          hourLabel: h.hourLabel,
          inflow: h.inflow,
          outflow: h.outflow,
          gpay: h.gpay,
          paytm: h.paytm,
          count: h.count,
        }))
    : [];

  return {
    merchant: {
      businessName: merchant?.businessName || 'Merchant',
      category: merchant?.category || 'General',
      upiId: merchant?.upiId || '',
      dailyTarget: merchant?.dailyTarget || 0,
      fullYearStats: merchant?.fullYearStats || null,
    },
    selectedDate,
    hasData: (dailyMetrics?.txnCount || 0) > 0 || (multiDayTrends?.daysCount || 0) > 0,
    selectedDaySummary: dailyMetrics
      ? {
          txnCount: dailyMetrics.txnCount,
          inflowTotal: dailyMetrics.inflowTotal,
          outflowTotal: dailyMetrics.outflowTotal,
          netCashFlow: dailyMetrics.netCashFlow,
          inflowCount: dailyMetrics.inflowCount,
          outflowCount: dailyMetrics.outflowCount,
          failedCount: dailyMetrics.failedCount || 0,
          failedRatePct: dailyMetrics.failedRatePct || 0,
          fraudCount: dailyMetrics.fraudCount || 0,
          avgOrderValue: Math.round(dailyMetrics.avgOrderValue),
          expenseRatioPct: dailyMetrics.expenseRatioPct,
          gpayAmount: dailyMetrics.sourceSplit.gpayAmount,
          gpayCount: dailyMetrics.sourceSplit.gpayCount,
          gpaySharePct: dailyMetrics.sourceSplit.gpaySharePct,
          paytmAmount: dailyMetrics.sourceSplit.paytmAmount,
          paytmCount: dailyMetrics.sourceSplit.paytmCount,
          paytmSharePct: dailyMetrics.sourceSplit.paytmSharePct,
          peakHour: dailyMetrics.peakHour
            ? `${dailyMetrics.peakHour.hourLabel} (${formatINR(dailyMetrics.peakHour.inflow)})`
            : 'None',
          slowestActiveHour: dailyMetrics.slowestActiveHour
            ? `${dailyMetrics.slowestActiveHour.hourLabel} (${formatINR(dailyMetrics.slowestActiveHour.inflow)})`
            : 'None',
          hourlyBreakdown,
          topCustomers: dailyMetrics.topCustomers.slice(0, 5),
          topSuppliers: dailyMetrics.topSuppliers.slice(0, 5),
        }
      : null,
    multiDayOverview: multiDayTrends
      ? {
          daysTracked: multiDayTrends.daysCount,
          totalInflow: multiDayTrends.totalInflow,
          totalOutflow: multiDayTrends.totalOutflow,
          totalNet: multiDayTrends.totalNet,
          avgDailyRevenue: Math.round(multiDayTrends.avgDailyRevenue),
          baselineAov: Math.round(multiDayTrends.baselineAov),
          recentDays: multiDayTrends.series,
        }
      : null,
    detectedAnomalies: (anomalies || []).map((a) => ({
      severity: a.severity,
      title: a.title,
      metric: a.metric,
      detail: a.detail,
      recommendation: a.recommendation,
    })),
    cashFlowAdvisory: advisory || null,
    upcomingIndianFestivals: upcomingFestivals,
  };
}

function buildSmartLocalAnswer(question, ctx) {
  if (!ctx.hasData || !ctx.selectedDaySummary) {
    return `No transactions are loaded for **${ctx.merchant.businessName}** yet. Upload your dataset (.zip / .csv / .json) or record live UPI payments so I can analyze your real business data.`;
  }

  const q = question.toLowerCase();
  const d = ctx.selectedDaySummary;
  const multi = ctx.multiDayOverview;
  const dateLabel = formatShortDate(ctx.selectedDate);

  // 1. Fraud & Failed UPI Transactions
  if (q.includes('fraud') || q.includes('fail') || q.includes('suspicious') || q.includes('security') || q.includes('error')) {
    const yr = ctx.merchant.fullYearStats;
    const lines = [
      `Security & Settlement Status for **${ctx.merchant.businessName}** (${dateLabel}):`,
      `• **Fraud-Flagged Attempts:** ${d.fraudCount} transaction(s)`,
      `• **Failed UPI Attempts:** ${d.failedCount} of ${d.txnCount} (${d.failedRatePct}% failure rate — excluded from settled revenue)`,
    ];
    if (yr) {
      const yrFailPct = ((yr.failedRows / Math.max(1, yr.totalRows)) * 100).toFixed(1);
      lines.push(
        ``,
        `**Full-Year 2024 Dataset Totals (${yr.totalRows.toLocaleString('en-IN')} rows):**`,
        `• Total Fraud Flags: **${yr.fraudRows}**`,
        `• Total Failed UPIs: **${yr.failedRows.toLocaleString('en-IN')}** (${yrFailPct}%)`
      );
    }
    lines.push(
      ``,
      `**Recommendation:** Keep both Google Pay and Paytm QR standees active at checkout to recover failed bank-server scans and verify UTRs for any flagged attempts.`
    );
    return lines.join('\n');
  }

  // 2. Google Pay vs Paytm Split
  if (q.includes('paytm') || q.includes('gpay') || q.includes('google pay') || q.includes('split') || q.includes('app') || q.includes('channel')) {
    const leader = d.gpayAmount >= d.paytmAmount ? 'Google Pay' : 'Paytm';
    const gap = Math.abs(d.gpayAmount - d.paytmAmount);
    const yr = ctx.merchant.fullYearStats;
    const lines = [
      `**UPI Payment App Split — ${dateLabel}:**`,
      `• **Google Pay:** ${formatINR(d.gpayAmount)} (${d.gpayCount} payments · **${d.gpaySharePct}%**)`,
      `• **Paytm:** ${formatINR(d.paytmAmount)} (${d.paytmCount} payments · **${d.paytmSharePct}%**)`,
      `• **Leading Channel:** ${leader} leads by ${formatINR(gap)} on ${dateLabel}.`,
    ];
    if (yr) {
      const yrTotal = yr.gpayTotal + yr.paytmTotal;
      const yrGpayPct = yrTotal > 0 ? Math.round((yr.gpayTotal / yrTotal) * 100) : 0;
      lines.push(
        ``,
        `**Full-Year 2024 Channel Split:** Google Pay **${yrGpayPct}%** (${formatINR(yr.gpayTotal)}) vs Paytm **${100 - yrGpayPct}%** (${formatINR(yr.paytmTotal)}).`
      );
    }
    return lines.join('\n');
  }

  // 3. Full-Year 2024 Totals
  if (q.includes('year') || q.includes('2024') || q.includes('annual') || q.includes('overall') || q.includes('total dataset')) {
    const yr = ctx.merchant.fullYearStats;
    if (yr) {
      return [
        `**Full-Year 2024 Summary — ${ctx.merchant.businessName}:**`,
        `• **Total Dataset Rows:** ${yr.totalRows.toLocaleString('en-IN')} across ${yr.daysCovered} days`,
        `• **Settled Inflows:** ${formatINR(yr.inflowTotal)} (Avg **${formatINR(yr.avgDailyInflow)}/day**)`,
        `• **Settled Outflows:** ${formatINR(yr.outflowTotal)}`,
        `• **Net Annual Cash Flow:** ${formatINR(yr.inflowTotal - yr.outflowTotal, { showSign: true })}`,
        `• **GPay vs Paytm Volume:** ${formatINR(yr.gpayTotal)} vs ${formatINR(yr.paytmTotal)}`,
        `• **Quality Signals:** ${yr.failedRows.toLocaleString('en-IN')} failed · ${yr.fraudRows} fraud-flagged`,
      ].join('\n');
    }
  }

  // 4. Sales Drop / Afternoon / Peak / Slow Hours / Hourly Breakdown / Anomalies
  if (
    q.includes('drop') ||
    q.includes('slow') ||
    q.includes('afternoon') ||
    q.includes('peak') ||
    q.includes('hour') ||
    q.includes('why') ||
    q.includes('anomal') ||
    q.includes('problem')
  ) {
    const afternoonSlots = d.hourlyBreakdown.filter((h) => h.hour >= 12 && h.hour <= 16);
    const afternoonTotal = afternoonSlots.reduce((s, h) => s + h.inflow, 0);
    const eveningSlots = d.hourlyBreakdown.filter((h) => h.hour >= 17 && h.hour <= 22);
    const eveningTotal = eveningSlots.reduce((s, h) => s + h.inflow, 0);

    const anomalyLines = ctx.detectedAnomalies.length
      ? ctx.detectedAnomalies.map((a) => `• **${a.title}** (${a.metric}): ${a.detail}`).join('\n')
      : `• No critical anomalies flagged on ${dateLabel}.`;

    return [
      `**Hourly & Anomaly Diagnosis — ${dateLabel}:**`,
      `• **Peak Hour:** ${d.peakHour}`,
      `• **Slowest Active Hour:** ${d.slowestActiveHour}`,
      `• **Afternoon (12 PM–4 PM) vs Evening (5 PM–10 PM):** ${formatINR(afternoonTotal)} vs ${formatINR(eveningTotal)}`,
      `• **Day AOV vs Baseline:** ${formatINR(d.avgOrderValue)} vs ${formatINR(multi?.baselineAov || 0)}`,
      ``,
      `**Detected Signals:**`,
      anomalyLines,
    ].join('\n');
  }

  // 5. Festival, Stock, Growth & Seasonal Suggestions
  if (
    q.includes('festival') ||
    q.includes('stock') ||
    q.includes('season') ||
    q.includes('prepare') ||
    q.includes('boost') ||
    q.includes('grow') ||
    q.includes('offer') ||
    q.includes('diwali') ||
    q.includes('ugadi') ||
    q.includes('navratri')
  ) {
    const fests = ctx.upcomingIndianFestivals;
    const primary = fests[0];
    const restock = ctx.cashFlowAdvisory?.restockBudget || Math.round(d.inflowTotal * 0.4);
    if (!primary) {
      return `Allocate up to **${formatINR(restock)}** for fast-moving **${ctx.merchant.category}** stock and run targeted combo offers during your slowest hour (${d.slowestActiveHour}).`;
    }
    return [
      `**Festival & Seasonal Growth Plan — ${ctx.merchant.category}:**`,
      `• **Next Key Occasion:** **${primary.name}** (${primary.date}, ~${primary.daysAway} days away · ${primary.season})`,
      `• **High-Demand Categories:** ${primary.demandDrivers.join(', ')}`,
      `• **Recommended Restock Budget:** **${formatINR(restock)}** (safe ~40% of ${dateLabel} inflows)`,
      `• **Playbook:** ${primary.actionPlaybook}`,
      d.slowestActiveHour !== 'None'
        ? `• **Off-Peak Opportunity:** Schedule a 10% UPI combo offer around **${d.slowestActiveHour}** to lift slower-hour traffic.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 6. Cash Flow, Profit, Outflow, Budget, Target
  if (
    q.includes('cash') ||
    q.includes('profit') ||
    q.includes('outflow') ||
    q.includes('expense') ||
    q.includes('net') ||
    q.includes('budget') ||
    q.includes('target') ||
    q.includes('surplus')
  ) {
    const adv = ctx.cashFlowAdvisory;
    return [
      `**Cash Flow & Liquidity — ${dateLabel}:**`,
      `• **Settled Inflows:** ${formatINR(d.inflowTotal)} (${d.inflowCount} payments)`,
      `• **Settled Outflows:** ${formatINR(d.outflowTotal)} (${d.outflowCount} payouts · ${d.expenseRatioPct}% expense ratio)`,
      `• **Net Cash Flow:** **${formatINR(d.netCashFlow, { showSign: true })}** (${adv?.healthLabel || 'Active'})`,
      adv
        ? `• **Suggested Restock Allocation:** ${formatINR(adv.restockBudget)} · **Reserve Buffer:** ${formatINR(adv.taxAndReserve)} · **Free Surplus:** ${formatINR(adv.reinvestableSurplus)}`
        : '',
      ctx.merchant.dailyTarget > 0
        ? `• **Daily Target Progress:** ${Math.round((d.inflowTotal / ctx.merchant.dailyTarget) * 100)}% of ${formatINR(ctx.merchant.dailyTarget)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 7. Multi-Day Trend / Best Day / Comparison / AOV
  if (
    q.includes('trend') ||
    q.includes('week') ||
    q.includes('compare') ||
    q.includes('best day') ||
    q.includes('worst day') ||
    q.includes('average') ||
    q.includes('aov')
  ) {
    const series = multi?.recentDays || [];
    const bestDay = series.length
      ? series.reduce((a, b) => (b.inflow > a.inflow ? b : a), series[0])
      : null;
    const lowestDay = series.length
      ? series.reduce((a, b) => (b.inflow < a.inflow ? b : a), series[0])
      : null;
    const vsAvgPct =
      multi?.avgDailyRevenue > 0
        ? Math.round(((d.inflowTotal - multi.avgDailyRevenue) / multi.avgDailyRevenue) * 100)
        : 0;

    return [
      `**Multi-Day Performance (${multi?.daysTracked || 0}-Day Window):**`,
      `• **${dateLabel} Revenue:** ${formatINR(d.inflowTotal)} (${vsAvgPct >= 0 ? `+${vsAvgPct}%` : `${vsAvgPct}%`} vs ${formatINR(multi?.avgDailyRevenue || 0)} daily avg)`,
      `• **Average Order Value (AOV):** ${formatINR(d.avgOrderValue)} (multi-day baseline: ${formatINR(multi?.baselineAov || 0)})`,
      bestDay ? `• **Best Day:** ${bestDay.label} with **${formatINR(bestDay.inflow)}** inflow` : '',
      lowestDay ? `• **Slowest Day:** ${lowestDay.label} with **${formatINR(lowestDay.inflow)}** inflow` : '',
      `• **Window Net Total:** ${formatINR(multi?.totalNet || 0, { showSign: true })}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 8. Top Customers / States / Suppliers
  if (q.includes('top') || q.includes('customer') || q.includes('state') || q.includes('bank') || q.includes('supplier') || q.includes('who')) {
    const custLines = d.topCustomers.length
      ? d.topCustomers.map((c, i) => `${i + 1}. **${c.name}** — ${formatINR(c.total)} (${c.count} txn)`).join('\n')
      : 'No customer inflows recorded on this date.';
    const supLines = d.topSuppliers.length
      ? d.topSuppliers.slice(0, 3).map((s, i) => `${i + 1}. **${s.name}** — ${formatINR(s.total)}`).join('\n')
      : 'No outflows recorded on this date.';

    return [
      `**Top Customer Segments — ${dateLabel}:**`,
      custLines,
      ``,
      `**Top Outflows / Bills:**`,
      supLines,
    ].join('\n');
  }

  // 9. Actionable Next Steps / Recommendations
  if (q.includes('recommend') || q.includes('action') || q.includes('what should i do') || q.includes('advice') || q.includes('tip')) {
    const nextFest = ctx.upcomingIndianFestivals[0];
    const tips = [
      `1. **Capture Off-Peak Volume:** Run a limited-time combo deal around **${d.slowestActiveHour}** while keeping staff ready for peak demand at **${d.peakHour}**.`,
      `2. **Protect Liquidity:** Allocate **${formatINR(ctx.cashFlowAdvisory?.restockBudget || Math.round(d.inflowTotal * 0.4))}** for inventory restock and keep **${formatINR(ctx.cashFlowAdvisory?.taxAndReserve || 0)}** in reserve.`,
      nextFest
        ? `3. **Seasonal Prep (${nextFest.name}):** Pre-stock ${nextFest.demandDrivers.slice(0, 2).join(' & ')} ahead of ${nextFest.date}.`
        : `3. **Dual-App QR:** Maintain high visibility for both Google Pay (${d.gpaySharePct}%) and Paytm (${d.paytmSharePct}%).`,
    ];
    if (d.failedCount > 0 || d.fraudCount > 0) {
      tips.push(
        `4. **UPI Reliability Check:** Review ${d.failedCount} failed attempt(s) and ${d.fraudCount} fraud alert(s) logged on ${dateLabel}.`
      );
    }
    return `**Top Recommendations for ${ctx.merchant.businessName} (${dateLabel}):**\n\n${tips.join('\n')}`;
  }

  // 10. Comprehensive Executive Snapshot (Default fallback)
  return [
    `**${ctx.merchant.businessName} — ${dateLabel} Executive Snapshot:**`,
    `• **Revenue:** ${formatINR(d.inflowTotal)} (${d.inflowCount} settled payments · AOV ${formatINR(d.avgOrderValue)})`,
    `• **Outflows:** ${formatINR(d.outflowTotal)} (${d.expenseRatioPct}% ratio) · **Net:** ${formatINR(d.netCashFlow, { showSign: true })}`,
    `• **UPI Split:** Google Pay **${d.gpaySharePct}%** (${formatINR(d.gpayAmount)}) · Paytm **${d.paytmSharePct}%** (${formatINR(d.paytmAmount)})`,
    `• **Peak / Slowest Hour:** ${d.peakHour} / ${d.slowestActiveHour}`,
    `• **Signals:** ${d.failedCount} failed · ${d.fraudCount} fraud alert(s) · ${ctx.detectedAnomalies.length} anomaly flag(s)`,
    ``,
    `Try asking about **Paytm vs GPay**, **sales drops**, **fraud/failed txns**, **cash flow**, **multi-day trends**, **full-year 2024 totals**, or **festival stock prep**!`,
  ].join('\n');
}

export async function askBusinessAssistant({ question, context }) {
  // Small natural response pacing so chat feels smooth and responsive (zero external API keys required)
  await new Promise((r) => setTimeout(r, 260));
  return {
    text: buildSmartLocalAnswer(question, context),
    mode: 'built-in-ai',
  };
}
