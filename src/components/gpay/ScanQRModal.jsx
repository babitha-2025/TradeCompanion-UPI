import React, { useState } from 'react';
import { QrCode, X, Camera, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import PinModal from '../common/PinModal';
import PaymentReceipt from '../common/PaymentReceipt';

export default function ScanQRModal({ isOpen, onClose }) {
  const { state, recordTransaction } = useApp();
  const [step, setStep] = useState('scan'); // 'scan' | 'pay'
  const [direction, setDirection] = useState('sent'); // 'sent' | 'received'
  const [paymentApp, setPaymentApp] = useState('Google Pay');
  const [partyName, setPartyName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep('scan');
    setPartyName('');
    setUpiId('');
    setAmount('');
    setNote('');
    setError('');
    setPinOpen(false);
    setReceiptTxn(null);
    onClose?.();
  };

  const handleProceedToPin = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!partyName.trim()) {
      setError('Enter payee / customer name.');
      return;
    }
    if (!upiId.trim() || !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@okaxis or name@paytm).');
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
          counterparty: partyName.trim(),
          upiId: upiId.trim(),
          amount: num,
          direction: 'received',
          paymentApp,
          note: note.trim() || 'QR Payment Received',
          category: 'QR Sales',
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
        counterparty: partyName.trim(),
        upiId: upiId.trim(),
        amount: Number(amount),
        direction: 'sent',
        paymentApp,
        note: note.trim() || 'QR Payment',
        category: 'QR Payment',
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
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#1E1E1E] border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-[#8AB4F8]" />
              <h3 className="text-base font-semibold text-white">Scan any UPI QR</h3>
            </div>
            <button
              onClick={resetAndClose}
              className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {step === 'scan' ? (
            <div className="p-5 space-y-5">
              {/* Simulated QR Viewfinder */}
              <div className="relative h-64 rounded-3xl bg-[#0A0B0E] border border-white/10 overflow-hidden flex flex-col items-center justify-center">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(26,115,232,0.12),transparent_70%)]" />
                {/* Frame corners */}
                <div className="relative w-52 h-52">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-[#1A73E8] rounded-tl-xl" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-[#1A73E8] rounded-tr-xl" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-[#1A73E8] rounded-bl-xl" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-[#1A73E8] rounded-br-xl" />
                  {/* Animated Laser */}
                  <div className="scan-laser absolute left-2 right-2 top-1 h-0.5 bg-gradient-to-r from-transparent via-[#8AB4F8] to-transparent shadow-[0_0_12px_#1A73E8]" />
                  <div className="w-full h-full flex flex-col items-center justify-center text-center px-4">
                    <Camera className="w-8 h-8 text-[#8AB4F8]/70 mb-2" />
                    <p className="text-xs text-[#9AA0A6]">Align UPI QR inside frame</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDirection('sent');
                    setStep('pay');
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#1A73E8] hover:bg-[#1967D2] text-white text-sm font-semibold transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Pay via QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection('received');
                    setStep('pay');
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-[#1E1E1E] border border-white/15 hover:bg-[#27282C] text-white text-sm font-semibold transition"
                >
                  <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                  <span>Receive QR Payment</span>
                </button>
              </div>

              <p className="text-[11px] text-center text-[#9AA0A6]">
                Supports interoperable Google Pay & Paytm UPI QR codes with instant ledger tagging.
              </p>
            </div>
          ) : (
            <form onSubmit={handleProceedToPin} className="p-5 space-y-4">
              {/* Direction Switch */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#1E1E1E] border border-white/10">
                <button
                  type="button"
                  onClick={() => setDirection('sent')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    direction === 'sent' ? 'bg-[#1A73E8] text-white' : 'text-[#9AA0A6] hover:text-white'
                  }`}
                >
                  Pay Out (Debit)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('received')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    direction === 'received' ? 'bg-emerald-600 text-white' : 'text-[#9AA0A6] hover:text-white'
                  }`}
                >
                  Receive Payment (Credit)
                </button>
              </div>

              {/* Payment App Source Selector */}
              <div>
                <label className="block text-xs text-[#9AA0A6] mb-1.5">UPI App Source</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Google Pay', 'Paytm'].map((app) => (
                    <button
                      key={app}
                      type="button"
                      onClick={() => setPaymentApp(app)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition ${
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
                <label className="block text-xs text-[#9AA0A6] mb-1">
                  {direction === 'received' ? 'Customer Name' : 'Merchant / Payee Name'}
                </label>
                <input
                  type="text"
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="Enter name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9AA0A6] mb-1">UPI ID</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder={paymentApp === 'Paytm' ? 'name@paytm' : 'name@okaxis'}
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
                  placeholder="Add a payment note"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#1A73E8]"
                />
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('scan')}
                  className="px-4 py-3 rounded-full bg-[#1E1E1E] border border-white/10 text-sm text-[#E8EAED] hover:bg-[#2A2B2F] transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition"
                >
                  {direction === 'received' ? 'Log Incoming Payment' : 'Proceed to UPI PIN'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <PinModal
        isOpen={pinOpen}
        title="Authorize QR Payment"
        recipient={partyName}
        amount={Number(amount)}
        expectedPin={state.accountHolder.pin}
        onVerify={handlePinVerified}
        onClose={() => setPinOpen(false)}
      />

      <PaymentReceipt transaction={receiptTxn} onDone={resetAndClose} />
    </>
  );
}
