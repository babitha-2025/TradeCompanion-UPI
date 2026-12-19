import React, { useState } from 'react';
import { Landmark, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import PinModal from '../common/PinModal';
import PaymentReceipt from '../common/PaymentReceipt';

export default function BankTransferModal({ isOpen, onClose }) {
  const { state, recordTransaction } = useApp();
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccount, setConfirmAccount] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setAccountNumber('');
    setConfirmAccount('');
    setIfsc('');
    setRecipientName('');
    setAmount('');
    setError('');
    setPinOpen(false);
    setReceiptTxn(null);
    onClose?.();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (accountNumber.trim().length < 9) {
      setError('Enter a valid bank account number (min 9 digits).');
      return;
    }
    if (accountNumber.trim() !== confirmAccount.trim()) {
      setError('Account numbers do not match.');
      return;
    }
    if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(ifsc.trim())) {
      setError('Enter a valid 11-character IFSC code (e.g. HDFC0001234).');
      return;
    }
    if (!recipientName.trim()) {
      setError('Enter recipient name.');
      return;
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid transfer amount.');
      return;
    }
    setError('');
    setPinOpen(true);
  };

  const handlePinVerified = async () => {
    setPinOpen(false);
    try {
      const txn = await recordTransaction({
        counterparty: recipientName.trim(),
        upiId: `${accountNumber.slice(-4)}@${ifsc.trim().toUpperCase()}`,
        amount: Number(amount),
        direction: 'sent',
        paymentApp: 'Google Pay',
        note: `Bank Transfer · IFSC ${ifsc.trim().toUpperCase()}`,
        category: 'Bank Transfer',
      });
      setReceiptTxn(txn);
    } catch (err) {
      setError(err.message || 'Transfer failed.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full max-w-[430px] bg-[#121212] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92vh] overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-4 bg-[#1E1E1E] border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Landmark className="w-5 h-5 text-[#8AB4F8]" />
              <h3 className="text-base font-semibold text-white">Bank transfer</h3>
            </div>
            <button
              onClick={resetAndClose}
              className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Bank account number</label>
              <input
                type="password"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter account number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Re-enter bank account number</label>
              <input
                type="text"
                inputMode="numeric"
                value={confirmAccount}
                onChange={(e) => setConfirmAccount(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm account number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">IFSC code</label>
              <input
                type="text"
                maxLength={11}
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                placeholder="e.g. SBIN0001234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm font-mono uppercase text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Recipient name</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Account holder name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Transfer Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-3 rounded-xl bg-[#1E1E1E] border border-white/10 text-xl font-bold text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition mt-2"
            >
              Continue to UPI PIN
            </button>
          </form>
        </div>
      </div>

      <PinModal
        isOpen={pinOpen}
        title="Authorize Bank Transfer"
        recipient={recipientName}
        amount={Number(amount)}
        expectedPin={state.accountHolder.pin}
        onVerify={handlePinVerified}
        onClose={() => setPinOpen(false)}
      />

      <PaymentReceipt transaction={receiptTxn} onDone={resetAndClose} />
    </>
  );
}
