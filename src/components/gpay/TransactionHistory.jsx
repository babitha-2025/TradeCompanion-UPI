import React, { useEffect, useState } from 'react';
import { ArrowLeft, Search, Filter, ReceiptText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../utils/api';
import { formatDateTime, formatINR } from '../../utils/formatters';
import LetterAvatar from '../common/LetterAvatar';
import PaymentReceipt from '../common/PaymentReceipt';

export default function TransactionHistory({ onBack, onOpenTradeCompanion }) {
  const { state, t, activeMerchant } = useApp();
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [directionFilter, setDirectionFilter] = useState('All');
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [gpayReceived, setGpayReceived] = useState(0);
  const [paytmReceived, setPaytmReceived] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.listTransactions({
          source: sourceFilter,
          direction: directionFilter,
          merchantId: activeMerchant?.id || '',
          q: query,
          limit: 50,
          offset: 0,
        });
        if (!cancelled) {
          setItems(res.transactions || []);
          setTotalCount(res.total || 0);
          setGpayReceived(Number(res.gpayReceived || 0));
          setPaytmReceived(Number(res.paytmReceived || 0));
        }
      } catch {
        if (!cancelled) {
          const fallback = activeMerchant?.id
            ? state.transactions.filter((tx) => tx.merchantId === activeMerchant.id)
            : state.transactions;
          setItems(fallback);
          setTotalCount(fallback.length);
          setGpayReceived(0);
          setPaytmReceived(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, sourceFilter, directionFilter, activeMerchant?.id, state.dataVersion, state.transactions]);

  const handleLoadMore = async () => {
    try {
      const res = await api.listTransactions({
        source: sourceFilter,
        direction: directionFilter,
        merchantId: activeMerchant?.id || '',
        q: query,
        limit: 50,
        offset: items.length,
      });
      setItems((prev) => [...prev, ...(res.transactions || [])]);
      setTotalCount(res.total || 0);
    } catch {
      // ignore
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-16 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-full bg-[#1E1E1E] border border-white/10 hover:bg-white/10 text-white transition"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white font-display">
              {t('txnHistoryTitle')}
            </h1>
            <p className="text-xs text-[#9AA0A6]">
              {totalCount.toLocaleString('en-IN')} {t('matchingRecords')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTradeCompanion}
          className="px-4 py-2 rounded-full bg-[#1A73E8]/20 hover:bg-[#1A73E8]/30 border border-[#8AB4F8]/40 text-[#8AB4F8] text-xs font-semibold transition"
        >
          {t('analyzeInTc')}
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#1E1E1E] border border-white/8 p-4">
          <p className="text-xs text-[#9AA0A6]">{t('matchingTxns')}</p>
          <p className="text-2xl font-bold text-white mt-1 font-display">
            {totalCount.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl bg-[#1E1E1E] border border-[#1A73E8]/25 p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8AB4F8]">
            <span className="w-2 h-2 rounded-full bg-[#1A73E8]" />
            {t('receivedViaGpay')}
          </span>
          <p className="text-2xl font-bold text-white mt-1 font-display">{formatINR(gpayReceived)}</p>
        </div>
        <div className="rounded-2xl bg-[#1E1E1E] border border-sky-500/25 p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            {t('receivedViaPaytm')}
          </span>
          <p className="text-2xl font-bold text-white mt-1 font-display">{formatINR(paytmReceived)}</p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-[#1E1E1E] border border-white/8 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#9AA0A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchTxnsPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#121212] border border-white/10 text-sm text-white placeholder:text-[#9AA0A6] focus:outline-none focus:border-[#1A73E8]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-[#9AA0A6] shrink-0" />
          {[
            { id: 'All', label: t('all') },
            { id: 'Google Pay', label: 'Google Pay' },
            { id: 'Paytm', label: 'Paytm' },
          ].map((src) => (
            <button
              key={src.id}
              type="button"
              onClick={() => setSourceFilter(src.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                sourceFilter === src.id
                  ? src.id === 'Paytm'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#1A73E8] border-[#1A73E8] text-white'
                  : 'bg-[#121212] border-white/10 text-[#9AA0A6] hover:text-white'
              }`}
            >
              {src.label}
            </button>
          ))}

          <span className="w-px h-4 bg-white/15" />

          {[
            { id: 'All', label: t('allTypes') },
            { id: 'received', label: t('received') },
            { id: 'sent', label: t('sent') },
          ].map((dir) => (
            <button
              key={dir.id}
              type="button"
              onClick={() => setDirectionFilter(dir.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                directionFilter === dir.id
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-[#121212] border-white/10 text-[#9AA0A6] hover:text-white'
              }`}
            >
              {dir.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Full-Width Web Data Table */}
      {loading && items.length === 0 ? (
        <div className="rounded-3xl bg-[#1E1E1E] border border-white/8 p-10 text-center text-xs text-[#9AA0A6]">
          Querying Python SQLite ledger...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-[#1E1E1E] border border-white/8 p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#1A73E8]/15 flex items-center justify-center mx-auto mb-3">
            <ReceiptText className="w-6 h-6 text-[#8AB4F8]" />
          </div>
          <h3 className="text-sm font-semibold text-white">No transactions found</h3>
          <p className="text-xs text-[#9AA0A6] mt-1.5">Try clearing your search or payment app filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#1E1E1E] border border-white/8 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 bg-[#16171A] text-[11px] uppercase tracking-wider text-[#9AA0A6]">
                    <th className="py-3.5 px-5 font-semibold">{t('colCounterparty')}</th>
                    <th className="py-3.5 px-4 font-semibold">{t('colPaymentSource')}</th>
                    <th className="py-3.5 px-4 font-semibold hidden md:table-cell">{t('colUpiRef')}</th>
                    <th className="py-3.5 px-4 font-semibold hidden sm:table-cell">{t('colTimestamp')}</th>
                    <th className="py-3.5 px-4 font-semibold hidden lg:table-cell">{t('colCategoryStatus')}</th>
                    <th className="py-3.5 px-5 font-semibold text-right">{t('colAmount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {items.map((txn) => {
                    const isReceived = txn.direction === 'received';
                    const isPaytm = txn.paymentApp === 'Paytm';
                    const isFailed = txn.status && txn.status !== 'SUCCESS';
                    return (
                      <tr
                        key={txn.id}
                        onClick={() => setSelectedTxn(txn)}
                        className="hover:bg-white/[0.03] cursor-pointer transition"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3 min-w-0">
                            <LetterAvatar name={txn.counterparty} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate max-w-[220px]">
                                {txn.counterparty}
                              </p>
                              <p className="text-[11px] text-[#9AA0A6] truncate max-w-[220px]">
                                {txn.upiId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                              isPaytm
                                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                : 'bg-[#1A73E8]/15 text-[#8AB4F8] border-[#1A73E8]/30'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${isPaytm ? 'bg-sky-400' : 'bg-[#8AB4F8]'}`}
                            />
                            {isReceived ? `Received via ${txn.paymentApp}` : `Paid via ${txn.paymentApp}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell font-mono text-xs text-[#E8EAED]">
                          {txn.upiRef}
                        </td>
                        <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-[#9AA0A6] whitespace-nowrap">
                          {formatDateTime(txn.timestamp)}
                        </td>
                        <td className="py-3.5 px-4 hidden lg:table-cell">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs text-[#E8EAED]">{txn.category || 'UPI'}</span>
                            {isFailed && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30">
                                FAILED
                              </span>
                            )}
                            {txn.fraudFlag && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Fraud Alert
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <p
                            className={`text-sm font-bold font-display ${
                              isFailed
                                ? 'text-[#9AA0A6] line-through'
                                : isReceived
                                  ? 'text-emerald-400'
                                  : 'text-white'
                            }`}
                          >
                            {isReceived ? `+${formatINR(txn.amount)}` : formatINR(txn.amount)}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {items.length < totalCount && (
            <button
              type="button"
              onClick={handleLoadMore}
              className="w-full py-3 rounded-2xl bg-[#1E1E1E] hover:bg-[#2A2B2F] border border-white/10 text-xs font-semibold text-[#8AB4F8] transition"
            >
              Load more ({(totalCount - items.length).toLocaleString('en-IN')} remaining)
            </button>
          )}
        </div>
      )}

      <PaymentReceipt transaction={selectedTxn} onDone={() => setSelectedTxn(null)} />
    </main>
  );
}
