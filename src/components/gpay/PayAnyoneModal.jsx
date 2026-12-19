import React, { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import LetterAvatar from '../common/LetterAvatar';
import PinModal from '../common/PinModal';
import PaymentReceipt from '../common/PaymentReceipt';

export default function PayAnyoneModal({ isOpen, initialContact = null, onClose }) {
  const { state, recentContacts, recordTransaction } = useApp();
  const [name, setName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paymentApp, setPaymentApp] = useState('Google Pay');
  const [direction, setDirection] = useState('sent');
  const [error, setError] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState(null);

  useEffect(() => {
    if (isOpen && initialContact) {
      setName(initialContact.name || '');
      setUpiId(initialContact.upiId || '');
      setPaymentApp(initialContact.lastApp === 'Paytm' ? 'Paytm' : 'Google Pay');
    } else if (isOpen && !initialContact) {
      setName('');
      setUpiId('');
    }
  }, [isOpen, initialContact]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setAmount('');
    setNote('');
    setError('');
    setPinOpen(false);
    setReceiptTxn(null);
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim()) {
      setError('Enter recipient or contact name.');
      return;
    }
    if (!upiId.trim() || !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. username@okaxis or username@paytm).');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount in ₹.');
      return;
    }
    setError('');

    if (direction === 'received') {
      try {
        const txn = await recordTransaction({
          counterparty: name.trim(),
          upiId: upiId.trim(),
          amount: num,
          direction: 'received',
          paymentApp,
          note: note.trim() || `Received via ${paymentApp}`,
          category: 'UPI Received',
        });
        setReceiptTxn(txn);
      } catch (err) {
        setError(err.message || 'Could not record payment.');
      }
    } else {
      setPinOpen(true);
    }
  };

  const handlePinVerified = async () => {
    setPinOpen(false);
    try {
      const txn = await recordTransaction({
        counterparty: name.trim(),
        upiId: upiId.trim(),
        amount: Number(amount),
        direction: 'sent',
        paymentApp,
        note: note.trim() || 'UPI Transfer',
        category: 'Peer / Vendor Transfer',
      });
      setReceiptTxn(txn);
    } catch (err) {
      setError(err.message || 'Payment failed.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full max-w-[430px] bg-[#121212] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92vh] overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-4 bg-[#1E1E1E] border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Send className="w-5 h-5 text-[#8AB4F8]" />
              <h3 className="text-base font-semibold text-white">Pay anyone</h3>
            </div>
            <button
              onClick={resetAndClose}
              className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Quick select from loaded dataset / recent session contacts */}
            {recentContacts.length > 0 && (
              <div>
                <p className="text-xs text-[#9AA0A6] mb-2">Recent contacts</p>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {recentContacts.slice(0, 8).map((c) => (
                    <button
                      key={c.upiId || c.name}
                      type="button"
                      onClick={() => {
                        setName(c.name);
                        setUpiId(c.upiId);
                        if (c.lastApp === 'Paytm' || c.lastApp === 'Google Pay') {
                          setPaymentApp(c.lastApp);
                        }
                      }}
                      className="flex flex-col items-center shrink-0 w-16 group"
                    >
                      <LetterAvatar name={c.name} size="sm" className="group-hover:scale-105 transition" />
                      <span className="mt-1 text-[11px] text-[#E8EAED] truncate w-full text-center">
                        {c.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#1E1E1E] border border-white/10">
              <button
                type="button"
                onClick={() => setDirection('sent')}
                className={`py-2 rounded-xl text-xs font-semibold transition ${
                  direction === 'sent' ? 'bg-[#1A73E8] text-white' : 'text-[#9AA0A6]'
                }`}
              >
                Send Money
              </button>
              <button
                type="button"
                onClick={() => setDirection('received')}
                className={`py-2 rounded-xl text-xs font-semibold transition ${
                  direction === 'received' ? 'bg-emerald-600 text-white' : 'text-[#9AA0A6]'
                }`}
              >
                Receive Payment
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1.5">Payment App Source</label>
              <div className="grid grid-cols-2 gap-2">
                {['Google Pay', 'Paytm'].map((app) => (
                  <button
                    key={app}
                    type="button"
                    onClick={() => setPaymentApp(app)}
                    className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                      paymentApp === app
                        ? app === 'Paytm'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-[#1A73E8]/25 border-[#8AB4F8] text-white'
                        : 'bg-[#1E1E1E] border-white/10 text-[#9AA0A6]'
                    }`}
                  >
                    {app}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Contact Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter full name or store"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">UPI ID / Phone@UPI</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder={paymentApp === 'Paytm' ? 'contact@paytm' : 'contact@okaxis'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Amount (₹)</label>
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

            <div>
              <label className="block text-xs text-[#9AA0A6] mb-1">Note (optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What is this payment for?"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition"
            >
              {direction === 'received' ? 'Record Received Payment' : 'Pay Securely'}
            </button>
          </form>
        </div>
      </div>

      <PinModal
        isOpen={pinOpen}
        title="Confirm UPI Payment"
        recipient={name}
        amount={Number(amount)}
        expectedPin={state.accountHolder.pin}
        onVerify={handlePinVerified}
        onClose={() => setPinOpen(false)}
      />

      <PaymentReceipt transaction={receiptTxn} onDone={resetAndClose} />
    </>
  );
}
