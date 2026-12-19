import React, { useState } from 'react';
import { Smartphone, Tv, Zap, Wifi, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import PinModal from '../common/PinModal';
import PaymentReceipt from '../common/PaymentReceipt';

const UTILITY_CONFIG = {
  mobile: {
    title: 'Mobile recharge',
    icon: Smartphone,
    providers: ['Jio Prepaid', 'Airtel Prepaid', 'Vi Prepaid', 'BSNL'],
    idLabel: '10-digit Mobile Number',
    idPlaceholder: '98XXXXXXXX',
    quickAmounts: [199, 299, 599, 799],
  },
  dth: {
    title: 'DTH / Cable TV',
    icon: Tv,
    providers: ['Tata Play', 'Airtel Digital TV', 'Dish TV', 'Sun Direct'],
    idLabel: 'Subscriber / Customer ID',
    idPlaceholder: 'Enter subscriber ID',
    quickAmounts: [250, 399, 550, 999],
  },
  electricity: {
    title: 'Electricity bill',
    icon: Zap,
    providers: ['BESCOM', 'TATA Power', 'MSEB / Mahavitaran', 'TANGEDCO'],
    idLabel: 'Consumer / CA Number',
    idPlaceholder: 'Enter consumer number',
    quickAmounts: [850, 1450, 2200, 3500],
  },
  broadband: {
    title: 'Broadband / Landline',
    icon: Wifi,
    providers: ['JioFiber', 'Airtel Xstream', 'ACT Fibernet', 'BSNL Broadband'],
    idLabel: 'Account / Landline Number',
    idPlaceholder: 'Enter account number',
    quickAmounts: [499, 799, 999, 1499],
  },
};

export default function UtilityBillModal({ billType, onClose }) {
  const { state, recordTransaction } = useApp();
  const config = UTILITY_CONFIG[billType] || null;
  const [provider, setProvider] = useState('');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState(null);

  if (!billType || !config) return null;

  const Icon = config.icon;
  const selectedProvider = provider || config.providers[0];

  const resetAndClose = () => {
    setProvider('');
    setAccountId('');
    setAmount('');
    setError('');
    setPinOpen(false);
    setReceiptTxn(null);
    onClose?.();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (accountId.trim().length < 5) {
      setError(`Please enter a valid ${config.idLabel.toLowerCase()}.`);
      return;
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount in ₹.');
      return;
    }
    setError('');
    setPinOpen(true);
  };

  const handlePinVerified = async () => {
    setPinOpen(false);
    try {
      const txn = await recordTransaction({
        counterparty: selectedProvider,
        upiId: `${billType}@bharatbillpay`,
        amount: Number(amount),
        direction: 'sent',
        paymentApp: 'Google Pay',
        note: `${config.title} · ID ${accountId.trim()}`,
        category: config.title,
      });
      setReceiptTxn(txn);
    } catch (err) {
      setError(err.message || 'Bill payment failed.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full max-w-[430px] bg-[#121212] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-5 py-4 bg-[#1E1E1E] border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Icon className="w-5 h-5 text-[#8AB4F8]" />
              <h3 className="text-base font-semibold text-white">{config.title}</h3>
            </div>
            <button
              onClick={resetAndClose}
              className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1.5">Operator / Biller</label>
              <div className="grid grid-cols-2 gap-2">
                {config.providers.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProvider(p)}
                    className={`py-2 px-3 rounded-xl text-xs font-medium border text-left truncate transition ${
                      selectedProvider === p
                        ? 'bg-[#1A73E8]/25 border-[#8AB4F8] text-white'
                        : 'bg-[#1E1E1E] border-white/10 text-[#9AA0A6] hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">{config.idLabel}</label>
              <input
                type="text"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder={config.idPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1.5">Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter bill or plan amount"
                className="w-full px-3.5 py-3 rounded-xl bg-[#1E1E1E] border border-white/10 text-xl font-bold text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
              <div className="flex gap-2 mt-2">
                {config.quickAmounts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setAmount(String(q))}
                    className="flex-1 py-1.5 rounded-lg bg-[#1E1E1E] border border-white/10 hover:border-[#8AB4F8]/60 text-xs text-[#E8EAED] transition"
                  >
                    ₹{q}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition"
            >
              Pay {amount ? `₹${amount}` : 'Bill'}
            </button>
          </form>
        </div>
      </div>

      <PinModal
        isOpen={pinOpen}
        title={`Pay ${config.title}`}
        recipient={selectedProvider}
        amount={Number(amount)}
        expectedPin={state.accountHolder.pin}
        onVerify={handlePinVerified}
        onClose={() => setPinOpen(false)}
      />

      <PaymentReceipt transaction={receiptTxn} onDone={resetAndClose} />
    </>
  );
}
