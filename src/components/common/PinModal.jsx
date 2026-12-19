import React, { useState } from 'react';
import { Delete, ShieldCheck, X, Check } from 'lucide-react';
import { formatINR } from '../../utils/formatters';

/**
 * Realistic Dark-Mode 4-Digit UPI PIN Verification Modal
 */
export default function PinModal({
  isOpen,
  title = 'Enter UPI PIN',
  subtitle = 'Primary UPI Bank Account •••• 4821',
  amount = null,
  recipient = '',
  expectedPin = '1234',
  onVerify,
  onClose,
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!isOpen) return null;

  const handleDigit = (d) => {
    if (verifying || pin.length >= 4) return;
    setError('');
    setPin((prev) => prev + d);
  };

  const handleBackspace = () => {
    if (verifying) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = () => {
    if (pin.length < 4) {
      setError('Enter your 4-digit UPI PIN');
      return;
    }
    if (expectedPin && pin !== expectedPin) {
      setError('Incorrect UPI PIN (Demo default PIN is 1234)');
      setPin('');
      return;
    }
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      setPin('');
      onVerify?.();
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[420px] bg-[#16171A] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#1E1E1E]">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#9AA0A6] font-medium">UPI Secure</p>
            <h3 className="text-base font-semibold text-white">{title}</h3>
          </div>
          <button
            onClick={() => {
              setPin('');
              setError('');
              onClose?.();
            }}
            className="p-2 rounded-full hover:bg-white/10 text-[#9AA0A6] hover:text-white transition"
            aria-label="Close PIN modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary strip */}
        <div className="px-5 py-3 bg-[#1A73E8]/10 border-b border-[#1A73E8]/20 flex items-center justify-between text-xs">
          <span className="text-[#E8EAED] truncate max-w-[65%]">
            {recipient ? `To: ${recipient}` : subtitle}
          </span>
          {amount !== null && amount !== undefined && (
            <span className="font-semibold text-[#8AB4F8] text-sm">{formatINR(amount)}</span>
          )}
        </div>

        {/* PIN Dots */}
        <div className="px-6 pt-6 pb-4 text-center">
          <p className="text-xs text-[#9AA0A6] mb-4">
            ENTER 4-DIGIT UPI PIN <span className="text-white/40">(default: 1234)</span>
          </p>

          <div className="flex items-center justify-center gap-4 mb-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-11 h-12 rounded-xl border flex items-center justify-center transition-all ${
                  pin.length > idx
                    ? 'border-[#1A73E8] bg-[#1A73E8]/15'
                    : 'border-white/15 bg-[#1E1E1E]'
                }`}
              >
                {pin.length > idx ? (
                  <span className="w-3 h-3 rounded-full bg-white" />
                ) : (
                  <span className="w-3 h-[2px] bg-white/25 rounded" />
                )}
              </div>
            ))}
          </div>

          {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
          {verifying && (
            <div className="flex items-center justify-center gap-2 text-xs text-[#8AB4F8] mt-2">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#8AB4F8] border-t-transparent animate-spin" />
              Verifying with UPI network...
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#9AA0A6] mt-3">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>NPCI UPI encrypted PIN verification</span>
          </div>
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-1.5 p-3 bg-[#121212] border-t border-white/10">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              disabled={verifying}
              className="h-13 rounded-xl bg-[#1E1E1E] hover:bg-[#2A2B2F] active:scale-95 text-white text-xl font-medium transition"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBackspace}
            disabled={verifying}
            className="h-13 rounded-xl bg-[#1E1E1E] hover:bg-[#2A2B2F] active:scale-95 text-[#9AA0A6] flex items-center justify-center transition"
            aria-label="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            disabled={verifying}
            className="h-13 rounded-xl bg-[#1E1E1E] hover:bg-[#2A2B2F] active:scale-95 text-white text-xl font-medium transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={verifying || pin.length < 4}
            className="h-13 rounded-xl bg-[#1A73E8] hover:bg-[#1967D2] disabled:opacity-40 active:scale-95 text-white flex items-center justify-center transition"
            aria-label="Confirm PIN"
          >
            <Check className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
