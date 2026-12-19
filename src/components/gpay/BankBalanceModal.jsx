import React, { useState } from 'react';
import { Building2, CheckCircle2, Edit3, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../utils/formatters';
import PinModal from '../common/PinModal';

export default function BankBalanceModal({ isOpen, onClose }) {
  const { state, activeMerchant, setAccountBalance } = useApp();
  const [unlocked, setUnlocked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [customBal, setCustomBal] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setUnlocked(false);
    setEditing(false);
    setCustomBal('');
    onClose?.();
  };

  if (!unlocked) {
    return (
      <PinModal
        isOpen={isOpen}
        title="Check Bank Balance"
        subtitle={
          activeMerchant
            ? `${activeMerchant.businessName} · ${activeMerchant.upiId}`
            : `${state.accountHolder.bankName} •••• ${state.accountHolder.accountLast4}`
        }
        expectedPin={activeMerchant?.passcode || state.accountHolder.pin}
        onVerify={() => setUnlocked(true)}
        onClose={handleClose}
      />
    );
  }

  const totalReceived = activeMerchant
    ? Number(activeMerchant.fullYearStats?.inflowTotal || 0)
    : Number(state.ledgerTotals?.totalReceived || 0);
  const totalSent = activeMerchant
    ? Number(activeMerchant.fullYearStats?.outflowTotal || 0)
    : Number(state.ledgerTotals?.totalSent || 0);
  const initialFloat = activeMerchant ? Number(activeMerchant.initialFloat || 0) : 0;
  const displayedBalance = activeMerchant
    ? Math.max(0, initialFloat + totalReceived - totalSent)
    : Number(state.bankBalance || 0);

  const handleSaveBalance = async (e) => {
    e.preventDefault();
    const num = Number(customBal);
    if (Number.isFinite(num) && num >= 0) {
      await setAccountBalance(num);
      setEditing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-[#1E1E1E] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#8AB4F8]" />
            <h3 className="text-base font-semibold text-white">
              {activeMerchant ? `${activeMerchant.businessName} Balance` : 'Bank balance'}
            </h3>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium mb-3">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Balance fetched securely</span>
          </div>

          <p className="text-xs text-[#9AA0A6]">
            {activeMerchant
              ? `${activeMerchant.businessName} · ${activeMerchant.upiId}`
              : `${state.accountHolder.bankName} •••• ${state.accountHolder.accountLast4}`}
          </p>

          <div className="text-4xl font-bold text-white mt-2 font-display">
            {formatINR(displayedBalance, { decimals: 2 })}
          </div>

          {activeMerchant && (
            <p className="text-[11px] text-[#9AA0A6] mt-1.5">
              Opening Float: <span className="text-white font-medium">{formatINR(initialFloat)}</span>
              {activeMerchant.dailyTarget > 0 && (
                <>
                  {' · '}Daily Target:{' '}
                  <span className="text-[#8AB4F8] font-medium">{formatINR(activeMerchant.dailyTarget)}</span>
                </>
              )}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 mt-5">
            <div className="rounded-2xl bg-[#121212] border border-white/8 p-3 text-left">
              <p className="text-[11px] text-[#9AA0A6]">Total Received</p>
              <p className="text-sm font-semibold text-emerald-400 mt-0.5">{formatINR(totalReceived)}</p>
            </div>
            <div className="rounded-2xl bg-[#121212] border border-white/8 p-3 text-left">
              <p className="text-[11px] text-[#9AA0A6]">Total Paid</p>
              <p className="text-sm font-semibold text-[#E8EAED] mt-0.5">{formatINR(totalSent)}</p>
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSaveBalance} className="mt-4 flex gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={customBal}
                onChange={(e) => setCustomBal(e.target.value)}
                placeholder={activeMerchant ? 'Enter opening float (₹)' : 'Enter current balance (₹)'}
                className="flex-1 px-3 py-2 rounded-xl bg-[#121212] border border-white/15 text-sm text-white focus:outline-none focus:border-[#1A73E8]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1A73E8] text-white text-xs font-semibold"
              >
                Save
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCustomBal(String(activeMerchant ? initialFloat : state.bankBalance));
                setEditing(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#8AB4F8] hover:text-white transition"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>
                {activeMerchant ? 'Set / update opening float balance' : 'Set / update opening bank balance'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            className="mt-6 w-full py-3 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
