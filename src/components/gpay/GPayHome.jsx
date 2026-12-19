import React, { useState } from 'react';
import {
  QrCode,
  Send,
  Landmark,
  Smartphone,
  Wallet,
  ReceiptText,
  Sparkles,
  Tv,
  Zap,
  Wifi,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  History,
  Building2,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatINR } from '../../utils/formatters';
import LetterAvatar from '../common/LetterAvatar';

export default function GPayHome({
  onOpenScanQR,
  onOpenPayAnyone,
  onOpenBankTransfer,
  onOpenUtilityBill,
  onOpenBankBalance,
  onOpenTransactions,
  onOpenTradeCompanion,
  onSelectContactToPay,
}) {
  const { state, t, activeMerchant, recentContacts } = useApp();
  const [showMoreContacts, setShowMoreContacts] = useState(false);

  const visibleContacts = showMoreContacts ? recentContacts.slice(0, 14) : recentContacts.slice(0, 7);
  const gpayVol = state.ledgerTotals?.gpayReceived || 0;
  const paytmVol = state.ledgerTotals?.paytmReceived || 0;
  const totalUpiVol = gpayVol + paytmVol;
  const gpayPct = totalUpiVol > 0 ? Math.round((gpayVol / totalUpiVol) * 100) : 0;
  const paytmPct = totalUpiVol > 0 ? 100 - gpayPct : 0;
  const totalTxns = state.ledgerTotals?.totalCount || state.transactions.length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 space-y-6">
      {/* Page Intro Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#8AB4F8]">
            {t('upiHubBadge')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white font-display mt-1">
            {activeMerchant
              ? `${t('welcomeBack')}, ${activeMerchant.businessName}`
              : t('upiHubTitle')}
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenTradeCompanion}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#1A73E8] to-[#1557B0] hover:brightness-110 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#1A73E8]/25 transition"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t('openTradeCompanionAi')}</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>

      {/* ROW 1: 12-Column Responsive Fintech Website Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. TOP ACTION GRID — Strictly 4 Blue Rounded-Square Icons */}
          <section
            aria-label={t('quickTransfersTitle')}
            className="rounded-3xl bg-[#1E1E1E] border border-white/8 p-5 sm:p-6"
          >
            <div className="mb-4">
              <h3 className="text-base font-semibold text-white">{t('quickTransfersTitle')}</h3>
              <p className="text-xs text-[#9AA0A6]">{t('quickTransfersSub')}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                {
                  label: t('scanAnyQr'),
                  sub: t('scanAnyQrSub'),
                  icon: QrCode,
                  onClick: onOpenScanQR,
                },
                {
                  label: t('payAnyone'),
                  sub: t('payAnyoneSub'),
                  icon: Send,
                  onClick: onOpenPayAnyone,
                },
                {
                  label: t('bankTransfer'),
                  sub: t('bankTransferSub'),
                  icon: Landmark,
                  onClick: onOpenBankTransfer,
                },
                {
                  label: t('mobileRecharge'),
                  sub: t('mobileRechargeSub'),
                  icon: Smartphone,
                  onClick: () => onOpenUtilityBill('mobile'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="group flex flex-col items-start p-4 rounded-2xl bg-[#121212] border border-white/8 hover:border-[#1A73E8]/60 hover:bg-[#181A20] active:scale-[0.98] text-left transition"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#1A73E8] group-hover:bg-[#257DF0] flex items-center justify-center shadow-lg shadow-[#1A73E8]/25 transition">
                      <Icon className="w-5 h-5 text-white" strokeWidth={2.1} />
                    </div>
                    <span className="mt-3 text-sm font-semibold text-white leading-snug">
                      {item.label}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#9AA0A6]">{item.sub}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. QUICK-ACTION PILL BAR & ENHANCED FEATURE ICON — Strictly 3 Items */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={onOpenBankBalance}
              className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#1E1E1E] border border-white/10 hover:border-white/25 hover:bg-[#242529] active:scale-[0.99] text-left transition"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#1A73E8]/15 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5 text-[#8AB4F8]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{t('bankBalance')}</p>
                <p className="text-[11px] text-[#9AA0A6] truncate">{t('pinVerifiedCheck')}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenTransactions}
              className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#1E1E1E] border border-white/10 hover:border-white/25 hover:bg-[#242529] active:scale-[0.99] text-left transition"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#1A73E8]/15 flex items-center justify-center shrink-0">
                <ReceiptText className="w-5 h-5 text-[#8AB4F8]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{t('navTransactions')}</p>
                <p className="text-[11px] text-[#9AA0A6] truncate">
                  {totalTxns.toLocaleString('en-IN')} {t('logsLabel')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenTradeCompanion}
              className="tc-pill-glow relative flex items-center gap-3.5 p-4 rounded-2xl bg-gradient-to-br from-[#1A73E8]/28 via-[#1E1E1E] to-[#0D47A1]/30 border border-[#8AB4F8]/55 hover:border-[#8AB4F8] active:scale-[0.99] text-left transition"
            >
              <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full bg-[#1A73E8] text-[9px] font-bold tracking-wider uppercase text-white shadow">
                {t('aiPortalBadge')}
              </span>
              <div className="w-11 h-11 rounded-2xl bg-[#1A73E8] flex items-center justify-center shadow-md shadow-[#1A73E8]/40 shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">TradeCompanion</p>
                <p className="text-[11px] text-[#8AB4F8] truncate">{t('tcCardSub')}</p>
              </div>
            </button>
          </section>
        </div>

        {/* Right 4 Columns: Account & Payment Source Overview Card */}
        <aside className="lg:col-span-4 rounded-3xl bg-[#1E1E1E] border border-white/8 p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9AA0A6]">
                {t('linkedBankHeader')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                {t('activeUpi')}
              </span>
            </div>

            <div className="rounded-2xl bg-[#121212] border border-white/8 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1A73E8]/15 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-[#8AB4F8]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {state.accountHolder.bankName}
                  </p>
                  <p className="text-xs text-[#9AA0A6]">
                    A/c •••• {state.accountHolder.accountLast4} · {state.accountHolder.upiId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenBankBalance}
                className="w-full py-2.5 rounded-xl bg-[#1A73E8]/18 hover:bg-[#1A73E8]/28 border border-[#1A73E8]/30 text-xs font-semibold text-[#8AB4F8] transition"
              >
                {t('checkBalanceBtn')}
              </button>
            </div>

            {/* Live GPay vs Paytm Volume Split */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA0A6]">{t('incomingSplit')}</span>
                <span className="text-white font-semibold">{gpayPct}% / {paytmPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#121212] overflow-hidden flex">
                <div className="bg-[#1A73E8] h-full" style={{ width: `${gpayPct}%` }} />
                <div className="bg-sky-400 h-full" style={{ width: `${paytmPct}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-xl bg-[#121212] border border-white/6 p-2.5">
                  <p className="text-[10px] text-[#8AB4F8] font-medium">Google Pay</p>
                  <p className="text-xs font-bold text-white mt-0.5 font-display">{formatINR(gpayVol)}</p>
                </div>
                <div className="rounded-xl bg-[#121212] border border-white/6 p-2.5">
                  <p className="text-[10px] text-sky-300 font-medium">Paytm</p>
                  <p className="text-xs font-bold text-white mt-0.5 font-display">{formatINR(paytmVol)}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/8 pt-3 space-y-1">
            <button
              type="button"
              onClick={onOpenTransactions}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition text-left"
            >
              <span className="flex items-center gap-2.5 text-xs font-medium text-white">
                <History className="w-4 h-4 text-[#8AB4F8]" />
                {t('seeTxnHistory')}
              </span>
              <ChevronRight className="w-4 h-4 text-[#9AA0A6]" />
            </button>
            <button
              type="button"
              onClick={onOpenBankBalance}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition text-left"
            >
              <span className="flex items-center gap-2.5 text-xs font-medium text-white">
                <Building2 className="w-4 h-4 text-[#8AB4F8]" />
                {t('checkBankBalance')}
              </span>
              <ChevronRight className="w-4 h-4 text-[#9AA0A6]" />
            </button>
          </div>
        </aside>
      </div>

      {/* ROW 2: Send Money + Minimal 4-Icon Bills & Recharges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-3xl bg-[#1E1E1E] border border-white/8 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">{t('sendMoney')}</h3>
              <p className="text-xs text-[#9AA0A6]">{t('sendMoneySub')}</p>
            </div>
            {recentContacts.length > 7 && (
              <button
                type="button"
                onClick={() => setShowMoreContacts((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#121212] border border-white/10 text-xs font-medium text-[#8AB4F8] hover:text-white transition"
              >
                <span>{showMoreContacts ? t('less') : t('more')}</span>
                {showMoreContacts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {visibleContacts.length > 0 ? (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-y-5 gap-x-3">
              {visibleContacts.map((contact) => (
                <button
                  key={contact.upiId || contact.name}
                  type="button"
                  onClick={() => onSelectContactToPay(contact)}
                  className="flex flex-col items-center group focus:outline-none"
                >
                  <LetterAvatar
                    name={contact.name}
                    size="md"
                    className="group-hover:scale-105 group-active:scale-95 transition shadow-md"
                  />
                  <span className="mt-2 text-[11.5px] text-[#E8EAED] truncate max-w-[78px]">
                    {contact.name}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() =>
                  recentContacts.length > 7 ? setShowMoreContacts((v) => !v) : onOpenPayAnyone()
                }
                className="flex flex-col items-center group focus:outline-none"
              >
                <div className="w-12 h-12 rounded-full bg-[#2A2B2F] border border-white/10 group-hover:bg-[#35373C] flex items-center justify-center transition">
                  {recentContacts.length > 7 ? (
                    showMoreContacts ? (
                      <ChevronUp className="w-5 h-5 text-[#8AB4F8]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#8AB4F8]" />
                    )
                  ) : (
                    <Plus className="w-5 h-5 text-[#8AB4F8]" />
                  )}
                </div>
                <span className="mt-2 text-[11.5px] text-[#9AA0A6]">
                  {recentContacts.length > 7 ? (showMoreContacts ? t('less') : t('more')) : t('newPay')}
                </span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 py-3">
              <button
                type="button"
                onClick={onOpenPayAnyone}
                className="px-4 py-2 rounded-full bg-[#1A73E8] text-white text-xs font-semibold"
              >
                {t('payAnyone')}
              </button>
            </div>
          )}
        </section>

        {/* 4. MINIMAL BILLS & RECHARGES SECTION — Strictly 4 Core Utility Icons */}
        <section className="lg:col-span-5 rounded-3xl bg-[#1E1E1E] border border-white/8 p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-white">{t('billsRecharges')}</h3>
            <p className="text-xs text-[#9AA0A6]">{t('billsRechargesSub')}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'mobile', label: t('mobileRecharge'), desc: t('mobileSub'), icon: Smartphone },
              { id: 'dth', label: t('dthCable'), desc: t('dthSub'), icon: Tv },
              { id: 'electricity', label: t('electricity'), desc: t('electricitySub'), icon: Zap },
              { id: 'broadband', label: t('broadband'), desc: t('broadbandSub'), icon: Wifi },
            ].map((bill) => {
              const Icon = bill.icon;
              return (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => onOpenUtilityBill(bill.id)}
                  className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#121212] border border-white/8 hover:border-[#1A73E8]/50 hover:bg-[#181A20] active:scale-[0.98] text-left transition"
                >
                  <div className="w-10 h-10 rounded-full bg-[#1A73E8]/15 border border-[#1A73E8]/25 group-hover:bg-[#1A73E8]/25 flex items-center justify-center shrink-0 transition">
                    <Icon className="w-4 h-4 text-[#8AB4F8]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{bill.label}</p>
                    <p className="text-[10.5px] text-[#9AA0A6] truncate">{bill.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* ROW 3: Live Recent Activity Preview */}
      <section className="rounded-3xl bg-[#1E1E1E] border border-white/8 overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">{t('recentActivity')}</h3>
            <p className="text-xs text-[#9AA0A6]">{t('recentActivitySub')}</p>
          </div>
          <button
            type="button"
            onClick={onOpenTransactions}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8AB4F8] hover:text-white transition"
          >
            <span>{t('seeTxnHistory')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-white/6">
          {state.transactions.slice(0, 5).map((txn) => {
            const isReceived = txn.direction === 'received';
            const isPaytm = txn.paymentApp === 'Paytm';
            const isFailed = txn.status && txn.status !== 'SUCCESS';
            return (
              <div
                key={txn.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <LetterAvatar name={txn.counterparty} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{txn.counterparty}</p>
                    <p className="text-xs text-[#9AA0A6] truncate">
                      {formatDateTime(txn.timestamp)} · <span className="font-mono">{txn.upiRef}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                      isPaytm
                        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                        : 'bg-[#1A73E8]/15 text-[#8AB4F8] border-[#1A73E8]/30'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isPaytm ? 'bg-sky-400' : 'bg-[#8AB4F8]'}`} />
                    {isReceived ? `${t('receivedVia')} ${txn.paymentApp}` : `${t('paidVia')} ${txn.paymentApp}`}
                  </span>

                  <p
                    className={`text-sm font-bold font-display min-w-[80px] text-right ${
                      isFailed ? 'text-[#9AA0A6] line-through' : isReceived ? 'text-emerald-400' : 'text-white'
                    }`}
                  >
                    {isReceived ? `+${formatINR(txn.amount)}` : formatINR(txn.amount)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
