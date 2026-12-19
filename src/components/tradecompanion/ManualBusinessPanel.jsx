
import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Smartphone,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import {
  formatINR,
  formatShortDate,
  formatTime,
} from '../../utils/formatters';

function todayLocal() {
  const d = new Date();
  const offset = d.getTimezoneOffset();

  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
}

export default function ManualBusinessPanel({
  merchant,
  onAfterSave,
  onOpenCharts,
  recentLivePayments = [],
}) {
  const { uiLang, refreshBootstrap } = useApp();

  const isKn = uiLang === 'kn';

  const [amount, setAmount] = useState('');
  const [dateKey, setDateKey] = useState(todayLocal());

  const [manualEntries, setManualEntries] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // =========================================
  // ONLINE PAYMENTS
  // =========================================

  const onlinePayments = useMemo(
    () =>
      (recentLivePayments || [])
        .filter(
          (txn) =>
            txn.merchantId === merchant?.id &&
            txn.direction === 'received' &&
            txn.paymentApp !== 'Cash'
        )
        .sort((a, b) =>
          String(b.timestamp).localeCompare(String(a.timestamp))
        )
        .slice(0, 8),
    [recentLivePayments, merchant?.id]
  );

  // =========================================
  // CASH TOTAL
  // =========================================

  const cashTotal = useMemo(
    () =>
      manualEntries
        .filter(
          (txn) =>
            txn.direction === 'received' &&
            txn.paymentApp === 'Cash'
        )
        .reduce(
          (sum, txn) => sum + Number(txn.amount || 0),
          0
        ),
    [manualEntries]
  );

  // =========================================
  // ONLINE TOTAL
  // =========================================

  const onlineTotal = useMemo(
    () =>
      onlinePayments.reduce(
        (sum, txn) => sum + Number(txn.amount || 0),
        0
      ),
    [onlinePayments]
  );

  // =========================================
  // LOAD CASH ENTRIES
  // =========================================

  const loadEntries = async () => {
    if (!merchant?.id) return;

    setLoading(true);

    try {
      const result = await api.getManualProfile(merchant.id);

      setManualEntries(
        (result.manualEntries || []).filter(
          (txn) => txn.paymentApp === 'Cash'
        )
      );
    } catch (err) {
      setError(err.message || 'Could not load cash entries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries();
  }, [merchant?.id]);

  // =========================================
  // SAVE CASH PAYMENT
  // =========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const cashAmount = Number(amount);

    if (!Number.isFinite(cashAmount) || cashAmount <= 0) {
      setError(
        isKn
          ? 'ಸರಿಯಾದ ನಗದು ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.'
          : 'Please enter a valid cash amount.'
      );

      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const result = await api.saveManualBusinessEntry(
        merchant.id,
        {
          entries: [
            {
              amount: cashAmount,
              direction: 'received',
              paymentApp: 'Cash',
              dateKey,
              hour: new Date().getHours(),
              counterparty: 'Cash Sale',
              category: 'Cash Sales',
              note: 'Cash received manually',
            },
          ],
        }
      );

      setAmount('');

      await refreshBootstrap();
      await loadEntries();

      onAfterSave?.(result.dashboard);

      setMessage(
        isKn
          ? 'ನಗದು ಮಾರಾಟ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ.'
          : 'Cash payment saved successfully.'
      );
    } catch (err) {
      setError(
        err.message || 'Could not save cash payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  // =========================================
  // DELETE CASH ENTRY
  // =========================================

  const handleDelete = async (id) => {
    try {
      await api.deleteManualEntry(merchant.id, id);

      await refreshBootstrap();
      await loadEntries();
    } catch (err) {
      setError(
        err.message || 'Could not delete cash entry.'
      );
    }
  };

  // =========================================
  // LIGHT THEME STYLES
  // =========================================

  const cardStyle =
    'rounded-2xl border border-[#E1E7EF] bg-white p-5 shadow-sm';

  const headingStyle =
    'font-semibold text-[#202124]';

  const inputStyle =
    'w-full rounded-xl border border-[#DCE3ED] bg-white px-4 py-3 text-[#202124] outline-none transition placeholder:text-[#929BA9] focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]';

  return (
    <div className="mx-auto max-w-4xl space-y-5">

      {/* PAYMENT OVERVIEW */}

      <section className={cardStyle}>

        <div className="mb-5">

          <h2 className="text-lg font-bold text-[#202124]">
            {isKn ? 'ಪಾವತಿ ವಿವರಗಳು' : 'Payment Overview'}
          </h2>

          <p className="mt-1 text-sm text-[#687385]">
            {isKn
              ? 'ನಗದು ಮಾತ್ರ ಕೈಯಾರೆ ನಮೂದಿಸಿ. ಆನ್‌ಲೈನ್ ಪಾವತಿಗಳು ಲಭ್ಯವಿರುವ ವಹಿವಾಟು ಡೇಟಾದಿಂದ ತೋರಿಸಲಾಗುತ್ತದೆ.'
              : 'Enter cash payments manually. Online payments are displayed from available transaction data.'}
          </p>

          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">

            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />

            <p className="text-xs leading-relaxed text-amber-800">
              {isKn
                ? 'ಸೂಚನೆ: ನೈಜ Google Pay/PhonePe/Paytm ಸ್ವಯಂ ಸಿಂಕ್ ಮಾಡಲು ಬ್ಯಾಂಕ್ ಅಥವಾ ಪಾವತಿ ಪೂರೈಕೆದಾರರ ಸಂಪರ್ಕ ಅಗತ್ಯ.'
                : 'Note: Direct automatic sync from real Google Pay, PhonePe or Paytm accounts requires a bank or payment-provider integration.'}
            </p>

          </div>

        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          {/* CASH CARD */}

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">

            <div className="flex items-center gap-2 text-sm font-medium text-[#687385]">

              <Banknote className="h-4 w-4 text-emerald-600" />

              {isKn ? 'ನಗದು ಮಾರಾಟ' : 'Cash received'}

            </div>

            <p className="mt-2 text-2xl font-bold text-emerald-600">
              {formatINR(cashTotal)}
            </p>

            <p className="mt-1 text-xs text-[#687385]">
              {isKn
                ? 'ಕೈಯಾರೆ ನಮೂದಿಸಿದ ಮೊತ್ತ'
                : 'Manually entered amount'}
            </p>

          </div>

          {/* ONLINE PAYMENT CARD */}

          <div className="rounded-xl border border-blue-200 bg-[#E8F0FE]/60 p-4">

            <div className="flex items-center gap-2 text-sm font-medium text-[#687385]">

              <Smartphone className="h-4 w-4 text-[#1A73E8]" />

              {isKn ? 'ಆನ್‌ಲೈನ್ ಪಾವತಿಗಳು' : 'Online payments'}

            </div>

            <p className="mt-2 text-2xl font-bold text-[#1A73E8]">
              {formatINR(onlineTotal)}
            </p>

            <p className="mt-1 text-xs text-[#687385]">
              {isKn
                ? 'ಲಭ್ಯವಿರುವ ವಹಿವಾಟು ಡೇಟಾ'
                : 'Available transaction data'}
            </p>

          </div>

        </div>

      </section>

      {/* ADD CASH PAYMENT */}

      <section className={cardStyle}>

        <div className="mb-5 flex items-center gap-2">

          <div className="rounded-lg bg-emerald-50 p-2">
            <Banknote className="h-5 w-5 text-emerald-600" />
          </div>

          <h3 className={headingStyle}>
            {isKn ? 'ನಗದು ಪಾವತಿ ನಮೂದಿಸಿ' : 'Add cash payment'}
          </h3>

        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* CASH AMOUNT */}

          <div>

            <label className="mb-2 block text-xs font-medium text-[#687385]">
              {isKn ? 'ನಗದು ಮೊತ್ತ (₹)' : 'Cash amount (₹)'}
            </label>

            <div className="relative">

              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-[#929BA9]">
                ₹
              </span>

              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) =>
                  setAmount(event.target.value)
                }
                placeholder="Enter cash received"
                className={`${inputStyle} pl-10 text-lg font-semibold`}
              />

            </div>

          </div>

          {/* DATE */}

          <div>

            <label className="mb-2 block text-xs font-medium text-[#687385]">
              {isKn ? 'ದಿನಾಂಕ' : 'Date'}
            </label>

            <input
              type="date"
              required
              value={dateKey}
              onChange={(event) =>
                setDateKey(event.target.value)
              }
              className={`${inputStyle} text-sm`}
            />

          </div>

          <p className="text-xs text-[#687385]">
            {isKn
              ? 'Google Pay, PhonePe, Paytm ಮುಂತಾದವುಗಳನ್ನು ಇಲ್ಲಿ ನಮೂದಿಸುವ ಅಗತ್ಯವಿಲ್ಲ.'
              : 'Do not enter Google Pay, PhonePe or Paytm payments here.'}
          </p>

          {/* SAVE BUTTON */}

          <button
            disabled={saving}
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1967D2] disabled:cursor-not-allowed disabled:opacity-50"
          >

            <Plus className="h-4 w-4" />

            {saving
              ? isKn
                ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...'
                : 'Saving...'
              : isKn
                ? 'ನಗದು ಉಳಿಸಿ'
                : 'Save cash payment'}

          </button>

        </form>

        {/* SUCCESS MESSAGE */}

        {message && (

          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">

            <CheckCircle2 className="h-4 w-4 shrink-0" />

            {message}

          </div>

        )}

        {/* ERROR MESSAGE */}

        {error && (

          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">

            <AlertCircle className="h-4 w-4 shrink-0" />

            {error}

          </div>

        )}

      </section>

      {/* RECENT ONLINE PAYMENTS */}

      <section className={cardStyle}>

        <div className="mb-3 flex items-center justify-between gap-3">

          <h3 className={headingStyle}>
            {isKn
              ? 'ಇತ್ತೀಚಿನ ಆನ್‌ಲೈನ್ ಪಾವತಿಗಳು'
              : 'Recent online payments'}
          </h3>

          <span className="shrink-0 rounded-full bg-[#E8F0FE] px-2.5 py-1 text-xs font-medium text-[#1A73E8]">
            {onlinePayments.length}{' '}
            {isKn ? 'ವಹಿವಾಟುಗಳು' : 'transactions'}
          </span>

        </div>

        {onlinePayments.length ? (

          <div className="divide-y divide-[#E1E7EF]">

            {onlinePayments.map((txn) => (

              <div
                key={txn.id}
                className="flex items-center justify-between gap-3 py-3"
              >

                <div className="flex min-w-0 items-center gap-3">

                  <div className="rounded-lg bg-[#E8F0FE] p-2">
                    <Smartphone className="h-4 w-4 text-[#1A73E8]" />
                  </div>

                  <div className="min-w-0">

                    <p className="truncate text-sm font-medium text-[#202124]">
                      {txn.counterparty || txn.paymentApp}
                    </p>

                    <p className="text-xs text-[#687385]">
                      {txn.paymentApp} · {formatShortDate(txn.timestamp)} · {formatTime(txn.timestamp)}
                    </p>

                  </div>

                </div>

                <p className="shrink-0 text-sm font-semibold text-[#1A73E8]">
                  +{formatINR(txn.amount)}
                </p>

              </div>

            ))}

          </div>

        ) : (

          <div className="py-8 text-center">

            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F3F6FC]">
              <Smartphone className="h-5 w-5 text-[#929BA9]" />
            </div>

            <p className="text-sm text-[#687385]">
              {isKn
                ? 'ಇನ್ನೂ ಆನ್‌ಲೈನ್ ವಹಿವಾಟುಗಳು ಲಭ್ಯವಿಲ್ಲ.'
                : 'No online transactions are available yet.'}
            </p>

          </div>

        )}

      </section>

      {/* CASH ENTRIES */}

      <section className={cardStyle}>

        <div className="mb-3 flex items-center justify-between gap-3">

          <h3 className={headingStyle}>
            {isKn ? 'ನಗದು ದಾಖಲೆಗಳು' : 'Cash entries'}
          </h3>

          <button
            type="button"
            onClick={loadEntries}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#1A73E8] transition hover:bg-[#E8F0FE] disabled:opacity-50"
          >

            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />

            {isKn ? 'ರಿಫ್ರೆಶ್' : 'Refresh'}

          </button>

        </div>

        {loading ? (

          <div className="py-6 text-center text-sm text-[#687385]">
            Loading...
          </div>

        ) : manualEntries.length ? (

          <div className="divide-y divide-[#E1E7EF]">

            {manualEntries.map((txn) => (

              <div
                key={txn.id}
                className="flex items-center justify-between gap-3 py-3"
              >

                <div className="flex min-w-0 items-center gap-3">

                  <div className="rounded-lg bg-emerald-50 p-2">
                    <Banknote className="h-4 w-4 text-emerald-600" />
                  </div>

                  <div>

                    <p className="text-sm font-medium text-[#202124]">
                      {isKn ? 'ನಗದು ಸ್ವೀಕರಿಸಲಾಗಿದೆ' : 'Cash received'}
                    </p>

                    <p className="text-xs text-[#687385]">
                      {formatShortDate(txn.timestamp)} · {formatTime(txn.timestamp)}
                    </p>

                  </div>

                </div>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">

                  <p className="text-sm font-semibold text-emerald-600">
                    +{formatINR(txn.amount)}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleDelete(txn.id)}
                    title="Delete cash entry"
                    className="rounded-lg p-2 text-[#929BA9] transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                </div>

              </div>

            ))}

          </div>

        ) : (

          <p className="py-6 text-center text-sm text-[#687385]">
            {isKn
              ? 'ಇನ್ನೂ ನಗದು ದಾಖಲೆಗಳಿಲ್ಲ.'
              : 'No cash entries yet.'}
          </p>

        )}

      </section>

      {/* DASHBOARD LINK */}

      {onOpenCharts && (

        <button
          type="button"
          onClick={onOpenCharts}
          className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm font-semibold text-[#1A73E8] transition hover:text-[#0D47A1]"
        >

          <span>
            {isKn
              ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಚಾರ್ಟ್‌ಗಳನ್ನು ನೋಡಿ'
              : 'View dashboard charts'}
          </span>

          <span aria-hidden="true">→</span>

        </button>

      )}

    </div>
  );
}
