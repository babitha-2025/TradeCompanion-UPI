
import React, { useEffect, useState } from 'react';
import { FileText, Copy, Check, Download, Upload } from 'lucide-react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../utils/formatters';

export default function ReportsPanel({ merchant, selectedDate, onOpenUpload }) {
  const { t } = useApp();
  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!merchant?.id) return;
    let cancelled = false;
    setLoading(true);

    api
      .getMerchantReport(merchant.id, period, selectedDate)
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [merchant?.id, period, selectedDate]);

  const handleCopy = () => {
    if (!report?.text) return;
    navigator.clipboard?.writeText(report.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!report?.text) return;

    const blob = new Blob([report.text], {
      type: 'text/plain;charset=utf-8',
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = `tradecompanion-${period}-summary-${selectedDate || 'report'}.txt`;
    a.click();

    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    if (!merchant?.id) return;

    window.open(
      `/api/merchants/${encodeURIComponent(merchant.id)}/report?format=csv`,
      '_blank'
    );
  };

  if (loading && !report) {
    return (
      <div className="rounded-3xl bg-white border border-[#E1E7EF] p-8 text-center text-xs text-[#687385] shadow-sm">
        Generating Python SQLite report...
      </div>
    );
  }

  if (!report || report.txnCount === 0) {
    return (
      <div className="rounded-3xl bg-white border border-[#E1E7EF] p-8 text-center space-y-3 shadow-sm">
        <FileText className="w-9 h-9 text-[#1A73E8] mx-auto" />

        <h3 className="text-base font-semibold text-[#202124]">
          No Business Data to Summarize Yet
        </h3>

        <p className="text-xs text-[#687385] max-w-md mx-auto leading-relaxed">
          Upload your dataset or record live UPI transactions to generate
          one-click Daily and Weekly business activity reports.
        </p>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white text-xs font-semibold transition shadow-sm"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Dataset</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white border border-[#E1E7EF] p-5 sm:p-6 space-y-5 shadow-sm">

        {/* Report Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#202124]">
              {t('reportsTitle')}
            </h3>

            <p className="text-xs text-[#687385] mt-1">
              {report.heading}
            </p>
          </div>

          {/* Daily / Weekly Selector */}
          <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#F3F6FC] border border-[#E1E7EF]">
            <button
              type="button"
              onClick={() => setPeriod('daily')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                period === 'daily'
                  ? 'bg-[#1A73E8] text-white shadow-sm'
                  : 'text-[#687385] hover:bg-white hover:text-[#202124]'
              }`}
            >
              {t('dailySummary')}
            </button>

            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                period === 'weekly'
                  ? 'bg-[#1A73E8] text-white shadow-sm'
                  : 'text-[#687385] hover:bg-white hover:text-[#202124]'
              }`}
            >
              {t('weeklySummary')}
            </button>
          </div>
        </div>

        {/* Report Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

          <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3.5">
            <p className="text-[11px] text-[#687385]">
              {t('totalRevenue')}
            </p>

            <p className="text-base font-bold text-emerald-600 mt-1 font-display">
              {formatINR(report.totalInflow)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3.5">
            <p className="text-[11px] text-[#687385]">
              {t('netCashFlow')}
            </p>

            <p className="text-base font-bold text-[#202124] mt-1 font-display">
              {formatINR(report.netCashFlow, { showSign: true })}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3.5">
            <p className="text-[11px] text-[#687385]">
              GPay vs Paytm
            </p>

            <p className="text-sm font-bold text-[#1A73E8] mt-1 font-display">
              {report.gpayPct}% / {report.paytmPct}%
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3.5">
            <p className="text-[11px] text-[#687385]">
              {t('topHour')}
            </p>

            <p className="text-sm font-bold text-[#202124] mt-1 font-display">
              {report.topHourLabel}
            </p>
          </div>
        </div>

        {/* Report Text */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#202124]">
            Business Activity Summary
          </p>

          <pre className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-4 text-[11.5px] leading-relaxed font-mono text-[#374151] overflow-x-auto whitespace-pre-wrap">
            {report.text}
          </pre>
        </div>

        {/* Report Actions */}
        <div className="flex flex-wrap items-center gap-2.5">

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white text-xs font-semibold transition shadow-sm"
          >
            {copied ? (
              <Check className="w-4 h-4" />
            ) : (
              <Copy className="w-4 h-4" />
            )}

            <span>
              {copied ? t('copied') : t('copySummary')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F3F6FC] border border-[#DCE3ED] text-[#374151] text-xs font-semibold transition"
          >
            <Download className="w-4 h-4 text-[#1A73E8]" />
            <span>{t('downloadTxt')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F3F6FC] border border-[#DCE3ED] text-[#374151] text-xs font-semibold transition"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>{t('exportCsv')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
