
import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  Tooltip,
  PieChart,
  Pie,
  AreaChart,
  Area,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  CalendarHeart,
  Clock,
  Wallet,
  Sparkles,
  CheckCircle2,
  Award,
} from 'lucide-react';
import { formatINR } from '../../utils/formatters';
import LetterAvatar from '../common/LetterAvatar';

const MINI_TOOLTIP = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E1E7EF',
  borderRadius: '10px',
  fontSize: '11px',
  color: '#202124',
  padding: '6px 10px',
  boxShadow: '0 4px 12px rgba(30, 50, 80, 0.08)',
};

/**
 * Light-themed Visual Representation Card rendered inside AI Assistant replies.
 */
export default function AssistantVisualCard({ visual, lang = 'en' }) {
  if (!visual || !visual.type) return null;
  const isKn = lang === 'kn';

  return (
    <div className="mb-3 rounded-2xl bg-white border border-[#E1E7EF] p-3.5 space-y-3 overflow-hidden shadow-sm">

      {/* Visual Card Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1A73E8] truncate">
          {visual.title}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-[9.5px] font-semibold shrink-0">
          {isKn ? 'ದೃಶ್ಯ ವಿವರ' : 'Visual View'}
        </span>
      </div>

      {/* 1. GOOGLE PAY VS PAYTM SPLIT */}
      {visual.type === 'upi_split' && (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-2 items-center">
            <div className="col-span-2 h-28">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Google Pay', value: visual.gpayAmount || 0 },
                      { name: 'Paytm', value: visual.paytmAmount || 0 },
                    ]}
                    dataKey="value"
                    innerRadius={28}
                    outerRadius={46}
                    paddingAngle={4}
                  >
                    <Cell fill="#1A73E8" />
                    <Cell fill="#38BDF8" />
                  </Pie>
                  <Tooltip contentStyle={MINI_TOOLTIP} formatter={(v) => formatINR(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="col-span-3 space-y-2">
              <div className="rounded-xl bg-[#E8F0FE] border border-[#C7DAFC] px-3 py-2 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-[#1A73E8] font-semibold">Google Pay</p>
                  <p className="text-sm font-bold text-[#202124] font-display">
                    {formatINR(visual.gpayAmount)}
                  </p>
                </div>
                <span className="text-base font-extrabold text-[#1A73E8] font-display">
                  {visual.gpayPct}%
                </span>
              </div>

              <div className="rounded-xl bg-[#EAF7FD] border border-[#C9EAF8] px-3 py-2 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-[#087EAE] font-semibold">Paytm</p>
                  <p className="text-sm font-bold text-[#202124] font-display">
                    {formatINR(visual.paytmAmount)}
                  </p>
                </div>
                <span className="text-base font-extrabold text-[#087EAE] font-display">
                  {visual.paytmPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="h-2.5 rounded-full bg-[#E8EDF5] overflow-hidden flex">
            <div className="bg-[#1A73E8] h-full" style={{ width: `${visual.gpayPct}%` }} />
            <div className="bg-sky-400 h-full" style={{ width: `${visual.paytmPct}%` }} />
          </div>
        </div>
      )}

      {/* 2. CASH FLOW & PROFIT VISUAL */}
      {visual.type === 'cashflow' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#EAF7F0] border border-[#C8E9D5] p-2.5 text-center">
              <p className="text-[10px] text-[#278653]">{isKn ? 'ಆದಾಯ' : 'Inflow'}</p>
              <p className="text-sm font-extrabold text-[#16834A] mt-0.5 font-display">
                {formatINR(visual.inflow)}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFF0F0] border border-[#F4D0D0] p-2.5 text-center">
              <p className="text-[10px] text-[#C44B55]">{isKn ? 'ಖರ್ಚು' : 'Outflow'}</p>
              <p className="text-sm font-extrabold text-[#D04450] mt-0.5 font-display">
                {formatINR(visual.outflow)}
              </p>
            </div>

            <div className="rounded-xl bg-[#E8F0FE] border border-[#C7DAFC] p-2.5 text-center">
              <p className="text-[10px] text-[#1A73E8]">{isKn ? 'ನಿವ್ವಳ ಲಾಭ' : 'Net Profit'}</p>
              <p className="text-sm font-extrabold text-[#202124] mt-0.5 font-display">
                {formatINR(visual.net, { showSign: true })}
              </p>
            </div>
          </div>

          {/* Visual Budget Allocation Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-[#687385]">
              <span>{isKn ? 'ಬಜೆಟ್ ಹಂಚಿಕೆ' : 'Recommended Allocation'}</span>
              <span className="text-[#16834A] font-semibold">{visual.healthLabel}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
              <div className="rounded-lg bg-[#F5F8FC] border border-[#E1E7EF] p-2">
                <span className="block w-full h-1 rounded bg-[#1A73E8] mb-1.5" />
                <p className="text-[#687385] text-[9.5px]">{isKn ? 'ಸ್ಟಾಕ್ (40%)' : 'Restock (40%)'}</p>
                <p className="font-bold text-[#202124]">{formatINR(visual.restockBudget)}</p>
              </div>

              <div className="rounded-lg bg-[#F5F8FC] border border-[#E1E7EF] p-2">
                <span className="block w-full h-1 rounded bg-amber-400 mb-1.5" />
                <p className="text-[#687385] text-[9.5px]">{isKn ? 'ಮೀಸಲು (20%)' : 'Reserve (20%)'}</p>
                <p className="font-bold text-[#202124]">{formatINR(visual.taxAndReserve)}</p>
              </div>

              <div className="rounded-lg bg-[#F5F8FC] border border-[#E1E7EF] p-2">
                <span className="block w-full h-1 rounded bg-emerald-500 mb-1.5" />
                <p className="text-[#687385] text-[9.5px]">{isKn ? 'ಉಳಿತಾಯ' : 'Free Surplus'}</p>
                <p className="font-bold text-[#16834A]">{formatINR(visual.reinvestableSurplus)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. HOURLY SALES DROPS, PEAKS & PROBLEMS MAP */}
      {visual.type === 'hourly_problems' && (
        <div className="space-y-3">
          {visual.bars?.length > 0 && (
            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visual.bars} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <XAxis dataKey="label" stroke="#687385" fontSize={9.5} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={MINI_TOOLTIP}
                    formatter={(v) => [formatINR(v), isKn ? 'ಮಾರಾಟ' : 'Revenue']}
                    labelFormatter={(lbl, payload) => payload?.[0]?.payload?.fullLabel || lbl}
                  />
                  <Bar dataKey="inflow" radius={[4, 4, 0, 0]}>
                    {visual.bars.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.status === 'peak'
                            ? '#34A66A'
                            : entry.status === 'dip'
                              ? '#E35D6A'
                              : '#1A73E8'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Color Legend + Peak vs Dip Pills */}
          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            <div className="rounded-xl bg-[#EAF7F0] border border-[#C8E9D5] px-2.5 py-2 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#16834A] shrink-0" />
              <div className="min-w-0">
                <p className="text-[9.5px] text-[#278653]">{isKn ? 'ಗರಿಷ್ಠ ಸಮಯ' : 'Peak Hour'}</p>
                <p className="font-bold text-[#202124] truncate">
                  {visual.peakHour ? `${visual.peakHour.hourLabel} · ${formatINR(visual.peakHour.inflow)}` : '—'}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF0F0] border border-[#F4D0D0] px-2.5 py-2 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[#D04450] shrink-0" />
              <div className="min-w-0">
                <p className="text-[9.5px] text-[#C44B55]">{isKn ? 'ಕಡಿಮೆ ಸಮಯ' : 'Slowest Hour'}</p>
                <p className="font-bold text-[#202124] truncate">
                  {visual.slowestHour ? `${visual.slowestHour.hourLabel} · ${formatINR(visual.slowestHour.inflow)}` : '—'}
                </p>
              </div>
            </div>
          </div>

          {visual.anomalies?.length > 0 && (
            <div className="space-y-1.5">
              {visual.anomalies.map((a, i) => (
                <div
                  key={i}
                  className={`rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2 text-[10.5px] ${
                    a.severity === 'critical'
                      ? 'bg-[#FFF0F0] border-[#F4D0D0] text-[#B8323D]'
                      : 'bg-[#FFF8E8] border-[#F4E2B9] text-[#956B12]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
  {isKn
    ? ({
        'High Outflow-to-Inflow Ratio': 'ಆದಾಯಕ್ಕೆ ಹೋಲಿಸಿದರೆ ಹೆಚ್ಚಿನ ಖರ್ಚು',
        'Shrinking Average Order Value (AOV)': 'ಸರಾಸರಿ ಆರ್ಡರ್ ಮೌಲ್ಯದಲ್ಲಿ ಇಳಿಕೆ',
      }[a.title] || a.title.replace('Declining Sales Window Around', 'ಮಾರಾಟ ಕಡಿಮೆಯಾಗುವ ಸಮಯ:'))
    : a.title}
</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-current/10 font-bold text-[9.5px] shrink-0">
                    {isKn
  ? a.metric.replace(' expense ratio', ' ಖರ್ಚಿನ ಪ್ರಮಾಣ').replace(' vs 14-day baseline', ' 14 ದಿನಗಳ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ')
  : a.metric}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. FESTIVAL & INVENTORY PLAN VISUAL */}
      {visual.type === 'festival_plan' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-gradient-to-r from-[#E8F0FE] to-[#F3EDFF] border border-[#D8DFF0] p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#1A73E8] flex items-center justify-center shrink-0">
                <CalendarHeart className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#202124] truncate">{visual.festivalName}</p>
                <p className="text-[10px] text-[#687385] truncate">{visual.festivalDate} · {visual.season}</p>
              </div>
            </div>

            <div className="text-center px-2.5 py-1.5 rounded-xl bg-white border border-[#E1E7EF] shrink-0">
              <p className="text-sm font-extrabold text-[#1A73E8] font-display">{visual.daysAway}</p>
              <p className="text-[9px] text-[#687385] uppercase">{isKn ? 'ದಿನಗಳು' : 'days'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-2.5">
              <p className="text-[9.5px] text-[#687385]">{isKn ? 'ಸುರಕ್ಷಿತ ಸ್ಟಾಕ್ ಬಜೆಟ್' : 'Safe Stock Budget'}</p>
              <p className="text-base font-extrabold text-[#16834A] font-display mt-0.5">
                {formatINR(visual.restockBudget)}
              </p>
            </div>

            <div className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-2.5">
              <p className="text-[9.5px] text-[#687385]">{isKn ? 'ಆಫರ್ ಸಮಯ' : 'Best Promo Window'}</p>
              <p className="text-sm font-bold text-[#1A73E8] font-display mt-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {visual.slowHour}
              </p>
            </div>
          </div>

          {visual.demandDrivers?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {visual.demandDrivers.map((item) => (
                <span
                  key={item}
                  className="px-2.5 py-1 rounded-full bg-[#E8F0FE] border border-[#C7DAFC] text-[10px] font-medium text-[#315F9E]"
                >
                  ★ {item}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. FRAUD & UPI RELIABILITY SHIELD */}
      {visual.type === 'risk_monitor' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-xl border p-3 flex items-center gap-2.5 ${
                visual.fraudCount > 0
                  ? 'bg-[#FFF0F0] border-[#F4D0D0]'
                  : 'bg-[#EAF7F0] border-[#C8E9D5]'
              }`}
            >
              {visual.fraudCount > 0 ? (
                <ShieldAlert className="w-6 h-6 text-[#D04450] shrink-0" />
              ) : (
                <ShieldCheck className="w-6 h-6 text-[#16834A] shrink-0" />
              )}
              <div>
                <p className="text-[9.5px] text-[#687385]">{isKn ? 'ಮೋಸದ ಎಚ್ಚರಿಕೆ' : 'Fraud Flags'}</p>
                <p className="text-lg font-extrabold text-[#202124] font-display">{visual.fraudCount}</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-3">
              <p className="text-[9.5px] text-[#687385]">{isKn ? 'ಯಶಸ್ವಿ UPI ದರ' : 'UPI Success Rate'}</p>
              <p className="text-lg font-extrabold text-[#16834A] font-display">{visual.successPct}%</p>
              <p className="text-[9.5px] text-[#D04450]">{visual.failedCount} {isKn ? 'ವಿಫಲ' : 'failed'}</p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-2.5 rounded-full bg-[#F4D0D0] overflow-hidden">
              <div className="bg-[#34A66A] h-full" style={{ width: `${visual.successPct}%` }} />
            </div>
            <div className="flex justify-between text-[10px] text-[#687385]">
              <span className="text-[#16834A]">{visual.successCount} {isKn ? 'ಯಶಸ್ವಿ' : 'Success'}</span>
              <span className="text-[#D04450]">{visual.failedCount} {isKn ? 'ವಿಫಲ' : 'Failed'}</span>
            </div>
          </div>
        </div>
      )}

      {/* 6. 14-DAY REVENUE TREND CHART */}
      {visual.type === 'trend_chart' && (
        <div className="space-y-2.5">
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={visual.series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="aiTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1A73E8" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#1A73E8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#687385" fontSize={9.5} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={MINI_TOOLTIP} formatter={(v) => [formatINR(v), isKn ? 'ಆದಾಯ' : 'Revenue']} />
                <Area type="monotone" dataKey="inflow" stroke="#1A73E8" strokeWidth={2} fill="url(#aiTrendFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            {visual.bestDay && (
              <div className="rounded-xl bg-[#EAF7F0] border border-[#C8E9D5] px-2.5 py-2 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#16834A] shrink-0" />
                <div>
                  <p className="text-[9.5px] text-[#278653]">{isKn ? 'ಅತ್ಯುತ್ತಮ ದಿನ' : 'Best Day'}</p>
                  <p className="font-bold text-[#202124]">{visual.bestDay.label} · {formatINR(visual.bestDay.inflow)}</p>
                </div>
              </div>
            )}

            {visual.lowDay && (
              <div className="rounded-xl bg-[#FFF8E8] border border-[#F4E2B9] px-2.5 py-2 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-[#B78620] shrink-0" />
                <div>
                  <p className="text-[9.5px] text-[#956B12]">{isKn ? 'ಕಡಿಮೆ ದಿನ' : 'Lowest Day'}</p>
                  <p className="font-bold text-[#202124]">{visual.lowDay.label} · {formatINR(visual.lowDay.inflow)}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. TOP CUSTOMERS RANKED BARS */}
      {visual.type === 'top_customers' && (
        <div className="space-y-2">
          {visual.items?.map((item, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-2 min-w-0">
                  <LetterAvatar name={item.name} size="xs" />
                  <span className="text-[#202124] font-medium truncate">{item.name}</span>
                </span>
                <span className="font-bold text-[#16834A] shrink-0">{formatINR(item.total)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#E8EDF5] overflow-hidden">
                <div className="h-full rounded-full bg-[#1A73E8]" style={{ width: `${item.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 8. FULL-YEAR 2024 OVERVIEW */}
      {visual.type === 'annual_overview' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-2.5">
              <p className="text-[9.5px] text-[#687385]">{isKn ? 'ವಾರ್ಷಿಕ ಆದಾಯ' : '2024 Revenue'}</p>
              <p className="text-sm font-extrabold text-[#16834A] font-display">{formatINR(visual.inflowTotal)}</p>
            </div>

            <div className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-2.5">
              <p className="text-[9.5px] text-[#687385]">{isKn ? 'ದೈನಂದಿನ ಸರಾಸರಿ' : 'Daily Avg'}</p>
              <p className="text-sm font-extrabold text-[#202124] font-display">{formatINR(visual.avgDaily)}</p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px]">
              <span className="text-[#1A73E8]">Google Pay {visual.gpayPct}%</span>
              <span className="text-[#087EAE]">Paytm {visual.paytmPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E8EDF5] overflow-hidden flex">
              <div className="bg-[#1A73E8] h-full" style={{ width: `${visual.gpayPct}%` }} />
              <div className="bg-sky-400 h-full" style={{ width: `${visual.paytmPct}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* 9. 3-STEP VISUAL ACTION ROADMAP */}
      {visual.type === 'action_roadmap' && (
        <div className="space-y-2">
          {visual.steps?.map((st, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#F5F8FC] border border-[#E1E7EF] p-2.5 flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#E8F0FE] border border-[#C7DAFC] flex items-center justify-center text-[#1A73E8] shrink-0">
                  {st.icon === 'clock' ? (
                    <Clock className="w-4 h-4" />
                  ) : st.icon === 'wallet' ? (
                    <Wallet className="w-4 h-4" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#202124] truncate">{st.title}</p>
                  <p className="text-[10px] text-[#1A73E8] truncate">{st.badge}</p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EAF7F0] border border-[#C8E9D5] text-[10px] font-semibold text-[#16834A] shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                {st.metric}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 10. DEFAULT DAILY VISUAL SNAPSHOT */}
      {visual.type === 'daily_snapshot' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#EAF7F0] border border-[#C8E9D5] p-2">
              <p className="text-[9.5px] text-[#278653]">{isKn ? 'ಆದಾಯ' : 'Revenue'}</p>
              <p className="text-xs font-extrabold text-[#16834A] font-display mt-0.5">
                {formatINR(visual.revenue)}
              </p>
            </div>

            <div className="rounded-xl bg-[#FFF0F0] border border-[#F4D0D0] p-2">
              <p className="text-[9.5px] text-[#C44B55]">{isKn ? 'ಖರ್ಚು' : 'Expenses'}</p>
              <p className="text-xs font-extrabold text-[#D04450] font-display mt-0.5">
                {formatINR(visual.expenses)}
              </p>
            </div>

            <div className="rounded-xl bg-[#E8F0FE] border border-[#C7DAFC] p-2">
              <p className="text-[9.5px] text-[#1A73E8]">{isKn ? 'ನಿವ್ವಳ' : 'Net'}</p>
              <p className="text-xs font-extrabold text-[#202124] font-display mt-0.5">
                {formatINR(visual.net, { showSign: true })}
              </p>
            </div>
          </div>

          {visual.spark?.length > 0 && (
            <div className="h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visual.spark} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
                  <XAxis dataKey="label" stroke="#687385" fontSize={9} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={MINI_TOOLTIP} formatter={(v) => [formatINR(v), isKn ? 'ಆದಾಯ' : 'Inflow']} />
                  <Bar dataKey="inflow" fill="#1A73E8" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[10px]">
            <div className="flex-1 space-y-1">
              <div className="flex justify-between">
                <span className="text-[#1A73E8]">GPay {visual.gpayPct}%</span>
                <span className="text-[#087EAE]">Paytm {visual.paytmPct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#E8EDF5] overflow-hidden flex">
                <div className="bg-[#1A73E8] h-full" style={{ width: `${visual.gpayPct}%` }} />
                <div className="bg-sky-400 h-full" style={{ width: `${visual.paytmPct}%` }} />
              </div>
            </div>

            {visual.alertsCount > 0 && (
              <span className="px-2 py-1 rounded-lg bg-[#FFF8E8] border border-[#F4E2B9] text-[#956B12] font-semibold shrink-0">
                ⚠ {visual.alertsCount}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
