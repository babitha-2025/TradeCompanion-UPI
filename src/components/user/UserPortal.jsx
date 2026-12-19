
import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  LogOut,
  CheckCircle2,
  Store,
  IndianRupee,
} from 'lucide-react';

import { useApp } from '../../context/AppContext';
import UserAuth from './UserAuth';
import { formatINR } from '../../utils/formatters';

export default function UserPortal({ onBack }) {
  const {
    state,
    activeUser,
    logoutUser,
    recordTransaction,
    uiLang,
  } = useApp();

  const isKn = uiLang === 'kn';
  const merchants = state.merchants || [];

  const [merchantId, setMerchantId] = useState(
    merchants[0]?.id || ''
  );

  const [amount, setAmount] = useState('');
  const [customerPin, setCustomerPin] = useState('');
  const [paymentApp, setPaymentApp] = useState(
    activeUser?.preferredApp || 'Google Pay'
  );

  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const words = isKn
    ? {
        back: 'ಹಿಂದೆ',
        logout: 'ಲಾಗ್ ಔಟ್',
        heading: 'ಗ್ರಾಹಕರ ಪಾವತಿ',
        hello: 'ನಮಸ್ಕಾರ',
        instruction:
          'ವ್ಯಾಪಾರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.',
        recorded: 'ಪಾವತಿ ದಾಖಲಿಸಲಾಗಿದೆ',
        receiptInfo:
          'ನಿಮ್ಮ ಪಾವತಿ ವ್ಯಾಪಾರಿಯ ದಾಖಲೆಗಳಿಗೆ ಸೇರಿಸಲಾಗಿದೆ.',
        another: 'ಮತ್ತೊಂದು ಪಾವತಿ ಮಾಡಿ',
        merchant: 'ವ್ಯಾಪಾರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
        choose: 'ವ್ಯಾಪಾರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
        amount: 'ಮೊತ್ತ',
        enterAmount: 'ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ',
        app: 'ಪಾವತಿ ಆ್ಯಪ್',
        note: 'ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)',
        addNote: 'ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ',
        continue: 'ಮುಂದುವರಿಸಿ',
        processing: 'ಪ್ರಕ್ರಿಯೆ ನಡೆಯುತ್ತಿದೆ…',
        selectMerchantError: 'ದಯವಿಟ್ಟು ವ್ಯಾಪಾರಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        amountError: 'ಮಾನ್ಯವಾದ ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.',
        pin: '6 ಅಂಕಿಯ ಗ್ರಾಹಕ PIN',
        pinError: 'ದಯವಿಟ್ಟು 6 ಅಂಕಿಯ ಗ್ರಾಹಕ PIN ನಮೂದಿಸಿ.',
        payError: 'ಪಾವತಿಯನ್ನು ದಾಖಲಿಸಲಾಗಲಿಲ್ಲ.',
      }
    : {
        back: 'Back',
        logout: 'Logout',
        heading: 'Customer payment',
        hello: 'Hello',
        instruction:
          'Select a merchant and enter the amount you want to pay.',
        recorded: 'Payment recorded',
        receiptInfo:
          "Your payment entry has been added to the merchant's records.",
        another: 'Make another payment',
        merchant: 'Select merchant',
        choose: 'Choose a merchant',
        amount: 'Amount',
        enterAmount: 'Enter amount',
        app: 'Payment app',
        note: 'Note (optional)',
        addNote: 'Add a note',
        continue: 'Continue',
        processing: 'Processing…',
        selectMerchantError: 'Please select a merchant.',
        amountError: 'Enter a valid amount.',
        pin: '6-digit customer PIN',
        pinError: 'Enter your valid 6-digit customer PIN.',
        payError: 'Payment could not be recorded.',
      };

  useEffect(() => {
    if (
      merchants.length &&
      !merchants.some((m) => m.id === merchantId)
    ) {
      setMerchantId(merchants[0].id);
    }
  }, [merchants, merchantId]);

  if (!activeUser) {
    return <UserAuth onBack={onBack} />;
  }

  const selectedMerchant = merchants.find(
    (m) => m.id === merchantId
  );

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');

    const value = Number(amount);

    if (!selectedMerchant) {
      return setError(words.selectMerchantError);
    }

    if (!Number.isFinite(value) || value <= 0) {
      return setError(words.amountError);
    }

    if (!/^\d{6}$/.test(customerPin)) {
      return setError(words.pinError);
    }

    setBusy(true);

    try {
      const txn = await recordTransaction({
        merchantId: selectedMerchant.id,
        customerId: activeUser.id,
        customerPin,
        direction: 'received',
        counterparty: activeUser.fullName,
        upiId: activeUser.upiId,
        amount: value,
        paymentApp,
        note:
          note.trim() ||
          `UPI payment from ${activeUser.fullName}`,
        category: 'Customer UPI Payment',
        sourceOrigin: 'user_portal',
      });

      setReceipt(txn);
      setAmount('');
      setCustomerPin('');
      setNote('');
    } catch (err) {
      setError(err.message || words.payError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={onBack}
            className="text-sm text-slate-600 flex items-center gap-2"
          >
            <ArrowLeft size={16} />
            {words.back}
          </button>

          <button
            onClick={() => {
              logoutUser();
              setReceipt(null);
            }}
            className="text-sm text-slate-600 flex items-center gap-2"
          >
            <LogOut size={16} />
            {words.logout}
          </button>
        </div>
      </header>

      <section className="max-w-xl mx-auto px-4 py-10">
        <div className="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-8">
          <div className="mb-7">
            <p className="text-sm text-blue-600 font-semibold">
              {words.heading}
            </p>

            <h1 className="text-2xl font-bold mt-1">
              {words.hello}, {activeUser.fullName}
            </h1>

            <p className="text-sm text-slate-500 mt-1">
              {words.instruction}
            </p>
          </div>

          {receipt ? (
            <div className="text-center py-5">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />

              <h2 className="text-xl font-bold">
                {words.recorded}
              </h2>

              <p className="text-3xl font-bold text-emerald-600 my-3">
                {formatINR(receipt.amount)}
              </p>

              <p className="text-sm text-slate-500">
                {words.receiptInfo}
              </p>

              <button
                onClick={() => setReceipt(null)}
                className="mt-6 w-full rounded-xl bg-blue-600 text-white py-3 font-semibold"
              >
                {words.another}
              </button>
            </div>
          ) : (
            <form onSubmit={handlePay} className="space-y-5">
              <label className="block text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <Store size={16} />
                  {words.merchant}
                </span>

                <select
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  <option value="">
                    {words.choose}
                  </option>

                  {merchants.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.businessName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <IndianRupee size={16} />
                  {words.amount}
                </span>

                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={words.enterAmount}
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-lg"
                />
              </label>

              <label className="block text-sm font-semibold">
                {words.pin}

                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  maxLength={6}
                  value={customerPin}
                  onChange={(e) =>
                    setCustomerPin(
                      e.target.value.replace(/\D/g, '').slice(0, 6)
                    )
                  }
                  placeholder="••••••"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 tracking-[0.6em] text-center text-lg"
                />
              </label>

              <label className="block text-sm font-semibold">
                {words.app}

                <select
                  value={paymentApp}
                  onChange={(e) => setPaymentApp(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  <option>Google Pay</option>
                  <option>Paytm</option>
                  <option>PhonePe</option>
                </select>
              </label>

              <label className="block text-sm font-semibold">
                {words.note}

                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={words.addNote}
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <button
                type="submit"
                disabled={
                  busy ||
                  !merchantId ||
                  !amount ||
                  customerPin.length !== 6
                }
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3"
              >
                {busy ? words.processing : words.continue}
              </button>
            </form>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 text-red-700 text-sm p-3">
              {error}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
