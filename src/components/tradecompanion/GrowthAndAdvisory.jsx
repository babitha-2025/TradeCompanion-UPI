
import React from 'react';
import {
  Sparkles,
  Wallet,
  CalendarHeart,
  PiggyBank,
  Upload,
} from 'lucide-react';

import {
  formatINR,
  formatShortDate,
} from '../../utils/formatters';

import { useApp } from '../../context/AppContext';

export default function GrowthAndAdvisory({
  merchant,
  selectedDate,
  dailyMetrics,
  advisory,
  culturalSuggestions,
  onOpenUpload,
}) {
  const { t } = useApp();

  // =========================================
  // LIGHT THEME STYLES
  // =========================================

  const sectionStyle =
    'rounded-3xl border border-[#E1E7EF] bg-white p-5 space-y-4 shadow-sm';

  const innerCardStyle =
    'rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4';

  const headingStyle =
    'text-sm font-semibold text-[#202124]';

  const mutedStyle =
    'text-xs text-[#687385]';

  return (
    <div className="space-y-5">

      {/* =====================================
          REAL-TIME CASH FLOW & FINANCIAL ADVISORY
      ===================================== */}

      <section className={sectionStyle}>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2.5">

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50">

              <Wallet className="h-5 w-5 text-emerald-600" />

            </div>

            <div>

              <h3 className={headingStyle}>
                {t('cashFlowAdvisory')}
              </h3>

              <p className={mutedStyle}>
                {formatShortDate(selectedDate)}
              </p>

            </div>

          </div>

          {advisory && (

            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                advisory.healthLabel === 'Healthy Surplus'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : advisory.healthLabel === 'Tight Margin'
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {advisory.healthLabel}
            </span>

          )}

        </div>

        {/* NO ADVISORY DATA */}

        {!advisory ? (

          <div className="space-y-3 rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] p-6 text-center">

            <PiggyBank className="mx-auto h-7 w-7 text-[#929BA9]" />

            <p className="text-xs leading-relaxed text-[#687385]">
              Load your dataset or log live transactions to generate real cash-flow allocation and restock budgeting advice.
            </p>

            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1967D2]"
            >

              <Upload className="h-3.5 w-3.5" />

              <span>Upload Dataset</span>

            </button>

          </div>

        ) : (

          <>

            {/* FINANCIAL METRICS */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              {/* INFLOWS */}

              <div className={innerCardStyle}>

                <p className={mutedStyle}>
                  {t('dailyInflows')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-emerald-600">
                  {formatINR(dailyMetrics.inflowTotal)}
                </p>

              </div>

              {/* PAYOUTS */}

              <div className={innerCardStyle}>

                <p className={mutedStyle}>
                  {t('supplierPayouts')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-rose-600">
                  {formatINR(dailyMetrics.outflowTotal)}
                </p>

              </div>

              {/* NET PROFIT */}

              <div className={innerCardStyle}>

                <p className={mutedStyle}>
                  {t('netProfit')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-[#202124]">
                  {formatINR(dailyMetrics.netCashFlow, {
                    showSign: true,
                  })}
                </p>

              </div>

            </div>

            {/* DAILY TARGET PROGRESS */}

            {advisory.targetProgressPct !== null && (

              <div className={innerCardStyle}>

                <div className="mb-2 flex items-center justify-between gap-2 text-xs">

                  <span className="text-[#687385]">
                    {t('dailyTargetProgress')}
                  </span>

                  <span className="font-semibold text-[#202124]">
                    {advisory.targetProgressPct}% of{' '}
                    {formatINR(advisory.target)}
                  </span>

                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]">

                  <div
                    className="h-full rounded-full bg-[#1A73E8] transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        advisory.targetProgressPct
                      )}%`,
                    }}
                  />

                </div>

              </div>

            )}

            {/* FINANCIAL RECOMMENDATIONS */}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

              {advisory.recommendations.map((rec) => (

                <div
                  key={rec.title}
                  className={`${innerCardStyle} space-y-2 transition hover:border-[#93B8F5]`}
                >

                  <div className="flex items-center justify-between gap-2">

                    <span className="text-xs font-semibold text-[#202124]">
                      {rec.title}
                    </span>

                    <span className="text-xs font-bold text-[#1A73E8]">
                      {rec.amount}
                    </span>

                  </div>

                  <p className="text-xs leading-relaxed text-[#687385]">
                    {rec.detail}
                  </p>

                  <span className="inline-block rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#1A73E8]">
                    {rec.tag}
                  </span>

                </div>

              ))}

            </div>

          </>

        )}

      </section>

      {/* =====================================
          AI GROWTH & CULTURAL SUGGESTIONS
      ===================================== */}

      <section className={sectionStyle}>

        <div className="flex items-center gap-2.5">

          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F0FE]">

            <CalendarHeart className="h-5 w-5 text-[#1A73E8]" />

          </div>

          <div>

            <h3 className={headingStyle}>
              {t('festivalPlaybook')}
            </h3>

            <p className="text-xs text-[#687385]">

              Tailored for{' '}

              <span className="font-medium text-[#202124]">
                {merchant?.category || 'your business'}
              </span>

              {' '}around upcoming local festivals, rituals & seasonal rushes

            </p>

          </div>

        </div>

        {/* FESTIVAL SUGGESTION CARDS */}

        {culturalSuggestions?.length > 0 ? (

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">

            {culturalSuggestions.map((item) => (

              <div
                key={item.name}
                className="flex flex-col justify-between space-y-3 rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4 transition hover:border-[#93B8F5]"
              >

                <div className="space-y-2">

                  <div className="flex items-start justify-between gap-2">

                    <h4 className="text-sm font-semibold leading-snug text-[#202124]">
                      {item.name}
                    </h4>

                    <span className="whitespace-nowrap rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-2 py-1 text-[10px] font-semibold text-[#1A73E8]">

                      {item.daysAway === 0
                        ? 'Now'
                        : `${item.daysAway}d away`}

                    </span>

                  </div>

                  <p className="text-[11px] text-[#687385]">
                    {item.targetDateLabel} · {item.categoryFocus}
                  </p>

                  {/* DEMAND DRIVERS */}

                  <div className="flex flex-wrap gap-1.5 pt-1">

                    {item.demandDrivers.map((driver) => (

                      <span
                        key={driver}
                        className="rounded-md border border-[#E1E7EF] bg-white px-2 py-1 text-[10px] text-[#687385]"
                      >
                        {driver}
                      </span>

                    ))}

                  </div>

                </div>

                {/* AI SUGGESTION */}

                <div className="flex gap-2 rounded-xl border border-[#D2E3FC] bg-[#E8F0FE] p-3 text-xs leading-relaxed text-[#344563]">

                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8]" />

                  <span>
                    {item.tailoredTip}
                  </span>

                </div>

              </div>

            ))}

          </div>

        ) : (

          <div className="rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] py-8 text-center">

            <CalendarHeart className="mx-auto mb-2 h-6 w-6 text-[#929BA9]" />

            <p className="text-sm text-[#687385]">
              No upcoming cultural or seasonal suggestions available.
            </p>

          </div>

        )}

      </section>

    </div>
  );
}
