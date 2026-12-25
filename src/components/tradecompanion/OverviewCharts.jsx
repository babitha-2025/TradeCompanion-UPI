
import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  Calendar,
  TrendingUp,
  TrendingDown,
  Upload,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Receipt,
  ShieldCheck,
  Filter,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatINR, formatShortDate, formatTime } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';
import LetterAvatar from '../common/LetterAvatar';

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E1E7EF',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#202124',
};

export default function OverviewCharts({
  availableDates,
  selectedDate,
  onSelectDate,
  dailyMetrics,
  multiDayTrends,
  anomalies,
  recentLivePayments = [],
  dataScope = 'all',
  onChangeScope,
  dataSourceSummary = null,
  businessProfile = null,
  onOpenUpload,
  onOpenManualEntry,
}) {
  const { uiLang } = useApp();
  const isKn = uiLang === 'kn';
  const [showAllLive, setShowAllLive] = useState(false);

  const liveCustomerPayments = recentLivePayments.filter(
    (p) => p.direction === 'received' || p.sourceOrigin === 'user_portal'
  );

  const hasAnySourceData =
    (dataSourceSummary?.totalRows || 0) > 0 ||
    (dailyMetrics?.txnCount || 0) > 0 ||
    (multiDayTrends?.daysCount || 0) > 0 ||
    liveCustomerPayments.length > 0;

  const hasScopedData =
    (dailyMetrics?.txnCount || 0) > 0 ||
    (multiDayTrends?.daysCount || 0) > 0;

  if (!hasAnySourceData) {
    return (
      <div className="mx-auto mt-6 max-w-2xl space-y-4 rounded-3xl border border-[#E1E7EF] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F0FE]">
          <Upload className="h-6 w-6 text-[#1A73E8]" />
        </div>

        <h3 className="font-display text-lg font-bold text-[#202124]">
          {isKn ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರದ ಡೇಟಾ ಸೇರಿಸಿ' : 'Add Your Business Data to Start'}
        </h3>

        <p className="mx-auto max-w-md text-sm leading-relaxed text-[#687385]">
          {isKn
            ? 'ನಿಮ್ಮ CSV ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಸ್ವಯಂ ವ್ಯಾಪಾರ ವಿವರ ನಮೂದಿಸಿ, ಅಥವಾ ಗ್ರಾಹಕ ಪೋರ್ಟಲ್ ಮೂಲಕ ನೇರ UPI ಪಾವತಿ ಸ್ವೀಕರಿಸಿ.'
            : 'Upload your UPI CSV/JSON dataset, enter your daily sales manually on the spot, or receive live UPI payments from the User Portal.'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onOpenManualEntry && (
            <button
              type="button"
              onClick={onOpenManualEntry}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>
                {isKn ? 'ಸ್ವಯಂ ವ್ಯಾಪಾರ ವಿವರ ನಮೂದಿಸಿ' : 'Enter Details Manually'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1A73E8] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1967D2]"
          >
            <Upload className="h-4 w-4" />
            <span>{isKn ? 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload Dataset'}</span>
          </button>
        </div>
      </div>
    );
  }

  const pieData = hasScopedData
    ? [
        {
          name: 'Google Pay',
          value: dailyMetrics.sourceSplit.gpayAmount,
          color: '#2563EB',
        },
        {
          name: 'Paytm',
          value: dailyMetrics.sourceSplit.paytmAmount,
          color: '#38BDF8',
        },
        ...(dailyMetrics.sourceSplit.otherAmount > 0
          ? [
              {
                name: 'PhonePe / Other',
                value: dailyMetrics.sourceSplit.otherAmount,
                color: '#A855F7',
              },
            ]
          : []),
      ].filter((d) => d.value > 0)
    : [];

  const isProfitable = (dailyMetrics?.netCashFlow || 0) >= 0;

  return (
    <div className="space-y-6">

      {/* 1. Date and Data Source Filter */}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E1E7EF] bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">

          {/* Date Picker */}

          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[#1A73E8]" />

            <span className="hidden text-xs text-[#687385] sm:inline">
              {isKn ? 'ದಿನಾಂಕ:' : 'Date:'}
            </span>

            <select
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="rounded-xl border border-[#DCE3ED] bg-[#F8FAFD] px-3 py-1.5 text-xs font-semibold text-[#202124] focus:border-[#1A73E8] focus:outline-none"
            >
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {formatShortDate(d)}
                </option>
              ))}
            </select>
          </div>

          {/* Data Scope Selector */}

          {onChangeScope && (
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 shrink-0 text-[#687385]" />

              <select
                value={dataScope}
                onChange={(e) => onChangeScope(e.target.value)}
                className="rounded-xl border border-[#DCE3ED] bg-[#F8FAFD] px-3 py-1.5 text-xs font-medium text-[#202124] focus:border-[#1A73E8] focus:outline-none"
              >
                <option value="all">
                  {isKn ? 'ಎಲ್ಲಾ ಡೇಟಾ' : 'All Data'} (
                  {(dataSourceSummary?.totalRows || 0).toLocaleString('en-IN')})
                </option>

                <option value="dataset">
                  {isKn ? 'ಅಪ್‌ಲೋಡ್ ಡೇಟಾಸೆಟ್' : 'Uploaded Dataset'} (
                  {(dataSourceSummary?.datasetRows || 0).toLocaleString('en-IN')})
                </option>

                <option value="manual">
                  {isKn ? 'ಸ್ವಯಂ ನಮೂದು' : 'Manual Entries'} (
                  {(dataSourceSummary?.manualRows || 0).toLocaleString('en-IN')})
                </option>
              </select>
            </div>
          )}
        </div>

        {/* Fixed Cost Information */}

        <div className="flex items-center gap-2.5">
          {businessProfile?.dailyFixedOverhead > 0 && (
            <span className="hidden rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 md:inline-block">
              {isKn ? 'ದೈನಂದಿನ ಸ್ಥಿರ ವೆಚ್ಚ:' : 'Fixed cost:'}{' '}
              {formatINR(businessProfile.dailyFixedOverhead)}/day
            </span>
          )}
        </div>
      </div>

      {/* Empty State for Selected Source Filter */}

      {!hasScopedData ? (
        <div className="space-y-3 rounded-3xl border border-[#E1E7EF] bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-[#202124]">
            {isKn
              ? 'ಈ ಫಿಲ್ಟರ್‌ನಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆ ಇಲ್ಲ'
              : 'No records in this source filter yet'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {onChangeScope && (
              <button
                type="button"
                onClick={() => onChangeScope('all')}
                className="rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1967D2]"
              >
                {isKn ? 'ಎಲ್ಲಾ ಡೇಟಾ ನೋಡಿ' : 'Show All Data'}
              </button>
            )}

            {onOpenManualEntry && (
              <button
                type="button"
                onClick={onOpenManualEntry}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                + {isKn ? 'ಸ್ವಯಂ ನಮೂದು ಸೇರಿಸಿ' : 'Add Manual Entry'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 2. Summary Cards */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {/* Money Received */}

            <div className="space-y-2 rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#687385]">
                  {isKn ? 'ಬಂದ ಹಣ (ಮಾರಾಟ)' : 'Money Received (Sales)'}
                </span>

                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50">
                  <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                </div>
              </div>

              <p className="font-display text-2xl font-extrabold tracking-tight text-emerald-600">
                {formatINR(dailyMetrics.inflowTotal)}
              </p>

              <p className="text-xs text-[#687385]">
                {dailyMetrics.inflowCount}{' '}
                {isKn ? 'ಗ್ರಾಹಕರ ಪಾವತಿಗಳು' : 'customer payments'}
              </p>
            </div>

            {/* Money Spent */}

            <div className="space-y-2 rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#687385]">
                  {isKn ? 'ಖರ್ಚಾದ ಹಣ (ಪಾವತಿ)' : 'Money Spent (Expenses)'}
                </span>

                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50">
                  <ArrowUpRight className="h-4 w-4 text-rose-600" />
                </div>
              </div>

              <p className="font-display text-2xl font-extrabold tracking-tight text-rose-600">
                {formatINR(dailyMetrics.outflowTotal)}
              </p>

              <p className="text-xs text-[#687385]">
                {dailyMetrics.expenseRatioPct}%{' '}
                {isKn ? 'ಆದಾಯದಲ್ಲಿ ಖರ್ಚಾಗಿದೆ' : 'of sales spent'}
              </p>
            </div>

            {/* Net Profit */}

            <div className="space-y-2 rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#687385]">
                  {isKn ? 'ನಿವ್ವಳ ಲಾಭ (ಉಳಿಕೆ)' : 'Net Profit (Take-Home)'}
                </span>

                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                    isProfitable ? 'bg-emerald-50' : 'bg-rose-50'
                  }`}
                >
                  {isProfitable ? (
                    <TrendingUp className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-rose-600" />
                  )}
                </div>
              </div>

              <p
                className={`font-display text-2xl font-extrabold tracking-tight ${
                  isProfitable ? 'text-[#202124]' : 'text-rose-600'
                }`}
              >
                {formatINR(dailyMetrics.netCashFlow, { showSign: true })}
              </p>

              <p className="text-xs text-[#687385]">
                {isKn ? 'ಗರಿಷ್ಠ ಮಾರಾಟ:' : 'Busiest hour:'}{' '}
                <span className="font-medium text-[#202124]">
                  {dailyMetrics.peakHour?.hourLabel || '—'}
                </span>
              </p>
            </div>

            {/* Average Bill */}

            <div className="space-y-2 rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#687385]">
                  {isKn ? 'ಸರಾಸರಿ ಬಿಲ್ ಮೌಲ್ಯ' : 'Avg Bill per Customer'}
                </span>

                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F0FE]">
                  <Receipt className="h-4 w-4 text-[#1A73E8]" />
                </div>
              </div>

              <p className="font-display text-2xl font-extrabold tracking-tight text-[#1A73E8]">
                {formatINR(dailyMetrics.avgOrderValue)}
              </p>

              <p className="text-xs text-[#687385]">
                {isKn ? 'ಸಾಮಾನ್ಯ ಸರಾಸರಿ:' : '14-day usual:'}{' '}
                <span className="font-medium text-[#202124]">
                  {formatINR(multiDayTrends.baselineAov)}
                </span>
              </p>
            </div>
          </div>

          {/* 3. Business Health and Alerts */}

          <div className="space-y-3.5 rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {anomalies.length === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                )}

                <h3 className="font-display text-sm font-bold text-[#202124]">
                  {isKn
                    ? 'ವ್ಯಾಪಾರದ ಆರೋಗ್ಯ ಮತ್ತು ಸಲಹೆಗಳು'
                    : 'Business Health & Action Tips'}
                </h3>
              </div>

              <span className="text-xs text-[#687385]">
                {formatShortDate(selectedDate)}
              </span>
            </div>

            {anomalies.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />

                <span>
                  {isKn
                    ? `${formatShortDate(selectedDate)} ರಂದು ನಿಮ್ಮ ವ್ಯಾಪಾರ ಉತ್ತಮವಾಗಿದೆ — ಯಾವುದೇ ಗಂಭೀರ ಸಮಸ್ಯೆ ಕಂಡುಬಂದಿಲ್ಲ.`
                    : `Everything looks healthy on ${formatShortDate(selectedDate)} — sales, average bill size, and spending are all on track.`}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {anomalies.map((anom) => {
                  
const isCrit = anom.severity === 'critical';

const isLowOrder =
  /low customer order volume/i.test(anom.title) ||
  /incoming customer payment/i.test(anom.detail);

const titleMap = {
  'anom-expense-ratio': 'ಆದಾಯಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಹೆಚ್ಚಿನ ಖರ್ಚು',
  'anom-aov-drop': 'ಸರಾಸರಿ ಬಿಲ್ ಮೌಲ್ಯದಲ್ಲಿ ಇಳಿಕೆ',
  'anom-failed-rate': 'UPI ಪಾವತಿ ವಿಫಲವಾಗುವ ಪ್ರಮಾಣ ಹೆಚ್ಚಾಗಿದೆ',
  'anom-rev-dip': '14 ದಿನಗಳ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ ದೈನಂದಿನ ಆದಾಯ ಕಡಿಮೆಯಾಗಿದೆ',
};

const title = !isKn
  ? anom.title
  : titleMap[anom.id] ||
    (isLowOrder
      ? 'ಗ್ರಾಹಕರ ಆರ್ಡರ್‌ಗಳ ಸಂಖ್ಯೆ ಕಡಿಮೆ'
      : anom.title
          .replace(
            /^Declining Sales Window Around/i,
            'ಮಾರಾಟ ಕಡಿಮೆಯಾಗುವ ಸಮಯ:'
          )
          .replace(
            /^Sales Far Below Daily Target$/i,
            'ದೈನಂದಿನ ಮಾರಾಟದ ಗುರಿಗಿಂತ ಕಡಿಮೆ'
          )
          .replace(
            /^Below Daily Sales Target$/i,
            'ದೈನಂದಿನ ಮಾರಾಟದ ಗುರಿಗಿಂತ ಕಡಿಮೆ'
          )
          .replace(
            /^Suspicious \/ Fraud-Flagged UPI Transaction$/i,
            'ಅನುಮಾನಾಸ್ಪದ UPI ಪಾವತಿ'
          ));

let metric = anom.metric;
let detail = anom.detail;
let recommendation = anom.recommendation;

if (isKn) {
  metric = metric
    .replace(
      /^Only (\d+) sale(s)? today\.?$/i,
      'ಇಂದು ಕೇವಲ $1 ಮಾರಾಟವಾಗಿದೆ.'
    )
    .replace(' expense ratio', ' ಖರ್ಚಿನ ಪ್ರಮಾಣ')
    .replace(' vs 14-day baseline', ' 14 ದಿನಗಳ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ')
    .replace(' vs avg day', ' ದೈನಂದಿನ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ')
    .replace(' avg/hr', ' ಗಂಟೆಯ ಸರಾಸರಿ')
    .replace(
      /^(\d+)% of ₹([\d,]+) goal$/i,
      '₹$2 ಗುರಿಯಲ್ಲಿ $1%'
    )
    .replace(
      /^(\d+) flagged txn\(s\)$/i,
      '$1 ಅನುಮಾನಾಸ್ಪದ ಪಾವತಿಗಳು'
    )
    .replace(
      /^(\d+)% failed \((\d+)\)$/i,
      '$1% ವಿಫಲ ($2)'
    )
    .replace(
      /^₹([\d,]+) vs ₹([\d,]+) avg\/hr$/i,
      '₹$1 / ಗಂಟೆ ಸರಾಸರಿ ₹$2'
    );

  const lowOrderMatch = detail.match(
    /Only\s+(\d+)\s+incoming customer payment\(s\)\s+recorded on\s+(.+?)\s*[—–-]/i
  );

  const failedMatch = detail.match(
    /^(\d+) of (\d+) UPI attempts failed due to bank\/network errors\.?$/i
  );

  const expenseMatch = detail.match(
    /^Outflows \((.*?)\) consumed (.*?)% of daily inflows \((.*?)\)\.$/i
  );

  const aovMatch = detail.match(
    /^Day AOV \((.*?)\) dropped below your 14-day average \((.*?)\)\.$/i
  );

  const revenueMatch = detail.match(
    /^Inflows \((.*?)\) trailed your 14-day daily average \((.*?)\)\.$/i
  );

  const hourlyMatch = detail.match(
    /^(?:Python )?statistical analysis identified sharp hourly sales dips at (.+?)\.?$/i
  );

  const targetMatch = detail.match(
    /^Today's sales \((.*?)\) are (.*?) short of your (.*?) daily target\.?$/i
  );

  const fraudMatch = detail.match(
    /^(?:TradeCompanion )?security monitoring detected (\d+) fraud-flagged UPI attempt\(s\) on (.+?)\.?$/i
  );

  if (isLowOrder && lowOrderMatch) {
    detail = `${lowOrderMatch[2]} ರಂದು ಕೇವಲ ${lowOrderMatch[1]} ಗ್ರಾಹಕರ ಪಾವತಿಗಳು ದಾಖಲಾಗಿವೆ. ಉತ್ತಮ ದೈನಂದಿನ ಆದಾಯಕ್ಕಾಗಿ ಆರ್ಡರ್‌ಗಳ ಸಂಖ್ಯೆಯನ್ನು ಹೆಚ್ಚಿಸಿ.`;
  } else if (targetMatch) {
    detail = `ಇಂದಿನ ಮಾರಾಟ ${targetMatch[1]}. ದೈನಂದಿನ ಗುರಿ ${targetMatch[3]} ತಲುಪಲು ಇನ್ನೂ ${targetMatch[2]} ಮಾರಾಟ ಅಗತ್ಯವಿದೆ.`;
  } else if (fraudMatch) {
    detail = `${fraudMatch[2]} ರಂದು ${fraudMatch[1]} ಅನುಮಾನಾಸ್ಪದ UPI ಪಾವತಿ ಪ್ರಯತ್ನಗಳನ್ನು ಭದ್ರತಾ ಮೇಲ್ವಿಚಾರಣೆ ಗುರುತಿಸಿದೆ.`;
  } else if (failedMatch) {
    detail = `${failedMatch[2]} UPI ಪಾವತಿ ಪ್ರಯತ್ನಗಳಲ್ಲಿ ${failedMatch[1]} ಬ್ಯಾಂಕ್ ಅಥವಾ ನೆಟ್‌ವರ್ಕ್ ಸಮಸ್ಯೆಯಿಂದ ವಿಫಲವಾಗಿವೆ.`;
  } else if (expenseMatch) {
    detail = `ಒಟ್ಟು ಆದಾಯ ${expenseMatch[3]} ರಲ್ಲಿ ${expenseMatch[1]} ಖರ್ಚಾಗಿದೆ (${expenseMatch[2]}%).`;
  } else if (aovMatch) {
    detail = `ಇಂದಿನ ಸರಾಸರಿ ಬಿಲ್ ${aovMatch[1]}, ಕಳೆದ 14 ದಿನಗಳ ಸರಾಸರಿ ${aovMatch[2]} ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`;
  } else if (revenueMatch) {
    detail = `ಒಟ್ಟು ಆದಾಯ ${revenueMatch[1]} 14 ದಿನಗಳ ದೈನಂದಿನ ಸರಾಸರಿ ${revenueMatch[2]} ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`;
  } else if (hourlyMatch) {
    detail = `ಗಂಟೆವಾರು ವಿಶ್ಲೇಷಣೆಯಲ್ಲಿ ${hourlyMatch[1]} ಸಮಯದಲ್ಲಿ ಮಾರಾಟದ ಇಳಿಕೆ ಕಂಡುಬಂದಿದೆ.`;
  }

  if (isLowOrder) {
    recommendation = 'ತ್ವರಿತ UPI ರಿಯಾಯಿತಿಗಳನ್ನು ನೀಡಿ ಹೆಚ್ಚಿನ ಗ್ರಾಹಕರನ್ನು ಆಕರ್ಷಿಸಿ ಅಥವಾ ಹೆಚ್ಚಿನ ಮಾರಾಟದ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ವಿವರವಾದ ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಿರಿ.';
  } else if (anom.id === 'anom-expense-ratio') {
    recommendation = 'ಪೂರೈಕೆದಾರರಿಗೆ ಮಾಡುವ ಪಾವತಿಗಳನ್ನು ಎರಡು ಹಂತಗಳಲ್ಲಿ ಮಾಡಿ. ಇದರಿಂದ ದಿನನಿತ್ಯದ ಹಣದ ಲಭ್ಯತೆಯನ್ನು ಕಾಪಾಡಬಹುದು.';
  } else if (anom.id === 'anom-aov-drop') {
    recommendation = 'ಹೆಚ್ಚುವರಿ ಉತ್ಪನ್ನಗಳ ಕಾಂಬೊ ಅಥವಾ ಕನಿಷ್ಠ ಬಿಲ್ ಆಫರ್‌ಗಳನ್ನು ನೀಡಿ. ಇದರಿಂದ ಪ್ರತಿ ಆರ್ಡರ್‌ನ ಮೌಲ್ಯ ಹೆಚ್ಚಿಸಬಹುದು.';
  } else if (anom.id === 'anom-failed-rate') {
    recommendation = 'ಚೆಕ್‌ಔಟ್ ಸ್ಥಳದಲ್ಲಿ Google Pay ಮತ್ತು Paytm ಪರ್ಯಾಯ QR ಕೋಡ್‌ಗಳನ್ನು ಗ್ರಾಹಕರಿಗೆ ಕಾಣುವಂತೆ ಇಡಿ.';
  } else if (anom.id === 'anom-rev-dip') {
    recommendation = 'Google Pay ಮತ್ತು Paytm ಗ್ರಾಹಕರಿಗೆ ಮತ್ತೆ ಖರೀದಿಸಲು ವಿಶೇಷ ಆಫರ್ ನೀಡಿ.';
  } else {
    const launchMatch = recommendation.match(
      /^Launch targeted off-peak flash deals around (.+?) to recover slow-hour revenue\.?$/i
    );

    if (launchMatch) {
      recommendation = `ಮಾರಾಟ ಕಡಿಮೆ ಇರುವ ${launchMatch[1]} ಸಮಯದಲ್ಲಿ ವಿಶೇಷ ರಿಯಾಯಿತಿಗಳನ್ನು ನೀಡಿ ಮಾರಾಟ ಹೆಚ್ಚಿಸಿ.`;
    }
  }
}

                  return (
                    <div
                      key={anom.id}
                      className={`space-y-2 rounded-2xl border p-4 ${
                        isCrit
                          ? 'border-rose-200 bg-rose-50'
                          : 'border-amber-200 bg-amber-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold leading-snug text-[#202124]">
                          {title}
                        </h4>

                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isCrit
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {metric}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#687385]">
                        {detail}
                      </p>

                      <div className="rounded-xl border border-[#E1E7EF] bg-white px-3 py-2 text-xs text-[#202124]">
                        <span className="font-semibold text-emerald-700">
                          {isKn ? 'ಪರಿಹಾರ:' : 'What to do:'}
                        </span>{' '}
                        {recommendation}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Live Customer UPI Payments */}

          {liveCustomerPayments.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50">
                    <Wallet className="h-4 w-4 text-emerald-600" />
                  </div>

                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#202124]">
                      <span>
                        {isKn
                          ? 'ಗ್ರಾಹಕ ಪೋರ್ಟಲ್‌ನ ನೇರ UPI ಪಾವತಿಗಳು'
                          : 'Live Payments from User Portal'}
                      </span>

                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {liveCustomerPayments.length}
                      </span>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {liveCustomerPayments[0]?.dateKey &&
                    selectedDate !== liveCustomerPayments[0].dateKey && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectDate(liveCustomerPayments[0].dateKey)
                        }
                        className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        {isKn
                          ? 'ಇಂದಿನ ಚಾರ್ಟ್ ನೋಡಿ'
                          : `View ${formatShortDate(liveCustomerPayments[0].dateKey)}`}
                      </button>
                    )}

                  {liveCustomerPayments.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllLive((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1A73E8] hover:text-[#0D47A1]"
                    >
                      <span>
                        {showAllLive
                          ? isKn
                            ? 'ಕಡಿಮೆ'
                            : 'Show less'
                          : isKn
                            ? 'ಎಲ್ಲಾ ನೋಡಿ'
                            : 'Show all'}
                      </span>

                      {showAllLive ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {(showAllLive
                  ? liveCustomerPayments.slice(0, 9)
                  : liveCustomerPayments.slice(0, 3)
                ).map((txn) => (
                  <div
                    key={txn.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <LetterAvatar name={txn.counterparty} size="xs" />

                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#202124]">
                          {txn.counterparty}
                        </p>

                        <p className="truncate text-[11px] text-[#687385]">
                          {txn.paymentApp} · {formatTime(txn.timestamp)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-display text-sm font-bold text-emerald-600">
                        +{formatINR(txn.amount)}
                      </p>

                      <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#687385]">
                        <ShieldCheck className="h-2.5 w-2.5 text-emerald-600" />
                        {txn.upiRef}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Hourly Sales and Payment App Share */}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm lg:col-span-2">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#202124]">
                  {isKn
                    ? 'ಗಂಟೆಗಳ ಮಾರಾಟ (ಯಾವ ಸಮಯದಲ್ಲಿ ಹೆಚ್ಚು ವ್ಯಾಪಾರ)'
                    : 'Hourly Sales — When Customers Paid Most'}
                </h3>

                <p className="mt-0.5 text-xs text-[#687385]">
                  {isKn
                    ? `${formatShortDate(selectedDate)} ರಂದು ಗಂಟೆವಾರು UPI ಆದಾಯ`
                    : `Hour-by-hour incoming UPI revenue on ${formatShortDate(selectedDate)}`}
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dailyMetrics.hourlySeries}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E2E8F0"
                    />

                    <XAxis
                      dataKey="hourLabel"
                      stroke="#687385"
                      fontSize={11}
                    />

                    <YAxis
                      stroke="#687385"
                      fontSize={11}
                      tickFormatter={(v) => `₹${v}`}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value) => formatINR(value)}
                    />

                    <Legend wrapperStyle={{ fontSize: '12px', color: '#687385' }} />

                    <Bar
                      dataKey="gpay"
                      name="Google Pay"
                      stackId="rev"
                      fill="#2563EB"
                    />

                    <Bar
                      dataKey="paytm"
                      name="Paytm"
                      stackId="rev"
                      fill="#38BDF8"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Payment App Share */}

            <div className="flex flex-col justify-between rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div>
                <h3 className="font-display text-sm font-bold text-[#202124]">
                  {isKn ? 'UPI ಆ್ಯಪ್ ಹಂಚಿಕೆ' : 'Payment App Share'}
                </h3>

                <p className="mt-0.5 text-xs text-[#687385]">
                  {isKn
                    ? 'ಯಾವ UPI ಆ್ಯಪ್ ಮೂಲಕ ಹೆಚ್ಚು ಹಣ ಬಂದಿದೆ'
                    : 'Which UPI app customers used most'}
                </p>
              </div>

              {pieData.length > 0 ? (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={70}
                          paddingAngle={4}
                        >
                          {pieData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={entry.color}
                            />
                          ))}
                        </Pie>

                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(v) => formatINR(v)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-[#F8FAFD] px-3.5 py-2">
                      <span className="flex items-center gap-2 text-[#687385]">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                        Google Pay ({dailyMetrics.sourceSplit.gpaySharePct}%)
                      </span>

                      <span className="font-semibold text-[#202124]">
                        {formatINR(dailyMetrics.sourceSplit.gpayAmount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#F8FAFD] px-3.5 py-2">
                      <span className="flex items-center gap-2 text-[#687385]">
                        <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                        Paytm ({dailyMetrics.sourceSplit.paytmSharePct}%)
                      </span>

                      <span className="font-semibold text-[#202124]">
                        {formatINR(dailyMetrics.sourceSplit.paytmAmount)}
                      </span>
                    </div>

                    {dailyMetrics.sourceSplit.otherAmount > 0 && (
                      <div className="flex items-center justify-between rounded-xl bg-[#F8FAFD] px-3.5 py-2">
                        <span className="flex items-center gap-2 text-[#687385]">
                          <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
                          PhonePe / Other ({dailyMetrics.sourceSplit.otherSharePct || 0}%)
                        </span>

                        <span className="font-semibold text-[#202124]">
                          {formatINR(dailyMetrics.sourceSplit.otherAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="py-12 text-center text-xs text-[#687385]">
                  {isKn
                    ? 'ಈ ದಿನಾಂಕದಂದು ಯಾವುದೇ UPI ಆದಾಯವಿಲ್ಲ.'
                    : 'No incoming UPI sales on this date.'}
                </p>
              )}
            </div>
          </div>

          {/* 6. Income vs Expenses and 14-Day Trend */}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#202124]">
                  {isKn
                    ? 'ಆದಾಯ vs ಖರ್ಚು (ಗಂಟೆವಾರು)'
                    : 'Money In vs. Money Out'}
                </h3>

                <p className="mt-0.5 text-xs text-[#687385]">
                  {isKn
                    ? `${formatShortDate(selectedDate)} ರಂದು ಬಂದ ಹಣ ಮತ್ತು ಖರ್ಚಾದ ಹಣದ ಹೋಲಿಕೆ`
                    : `Compare sales coming in against expenses going out on ${formatShortDate(selectedDate)}`}
                </p>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dailyMetrics.hourlySeries}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E2E8F0"
                    />

                    <XAxis
                      dataKey="hourLabel"
                      stroke="#687385"
                      fontSize={11}
                    />

                    <YAxis
                      stroke="#687385"
                      fontSize={11}
                      tickFormatter={(v) => `₹${v}`}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(v) => formatINR(v)}
                    />

                    <Legend wrapperStyle={{ fontSize: '12px', color: '#687385' }} />

                    <Bar
                      dataKey="inflow"
                      name={isKn ? 'ಆದಾಯ' : 'Money In'}
                      fill="#34D399"
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="outflow"
                      name={isKn ? 'ಖರ್ಚು' : 'Money Out'}
                      fill="#FB7185"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 14-Day Trend */}

            <div className="rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="font-display text-sm font-bold text-[#202124]">
                  {isKn
                    ? '14-ದಿನಗಳ ಮಾರಾಟ ಮತ್ತು ಲಾಭದ ಪ್ರವೃತ್ತಿ'
                    : '14-Day Sales & Profit Trend'}
                </h3>

                <p className="mt-0.5 text-xs text-[#687385]">
                  {isKn
                    ? `ಕಳೆದ ${multiDayTrends.daysCount} ದಿನಗಳಲ್ಲಿ ನಿಮ್ಮ ವ್ಯಾಪಾರ ಹೇಗೆ ಬೆಳೆಯುತ್ತಿದೆ`
                    : `See whether your daily sales and profit are rising across the past ${multiDayTrends.daysCount} day(s)`}
                </p>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={multiDayTrends.series}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="inflowGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#2563EB"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="#2563EB"
                          stopOpacity={0}
                        />
                      </linearGradient>

                      <linearGradient
                        id="netGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#34D399"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="#34D399"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E2E8F0"
                    />

                    <XAxis
                      dataKey="label"
                      stroke="#687385"
                      fontSize={11}
                    />

                    <YAxis
                      stroke="#687385"
                      fontSize={11}
                      tickFormatter={(v) => `₹${v}`}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(v) => formatINR(v)}
                    />

                    <Legend wrapperStyle={{ fontSize: '12px', color: '#687385' }} />

                    <Area
                      type="monotone"
                      dataKey="inflow"
                      name={isKn ? 'ಮಾರಾಟ' : 'Daily Sales'}
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fill="url(#inflowGrad)"
                    />

                    <Area
                      type="monotone"
                      dataKey="net"
                      name={isKn ? 'ನಿವ್ವಳ ಲಾಭ' : 'Net Profit'}
                      stroke="#10B981"
                      strokeWidth={2.5}
                      fill="url(#netGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
