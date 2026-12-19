import React from 'react';
import { CheckCircle2, Copy, Check } from 'lucide-react';
import { formatDateTime, formatINR } from '../../utils/formatters';
import LetterAvatar from './LetterAvatar';

export default function PaymentReceipt({ transaction, onDone }) {
  const [copied, setCopied] = React.useState(false);

  if (!transaction) return null;

  const isReceived = transaction.direction === 'received';
  const isPaytm = transaction.paymentApp === 'Paytm';

  const copyRef = () => {
    navigator.clipboard?.writeText(transaction.upiRef);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[390px] bg-[#1E1E1E] border border-white/10 rounded-3xl p-6 text-center shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-9 h-9 text-emerald-400" />
        </div>

        <p className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
          {isReceived ? 'Payment Received' : 'Payment Successful'}
        </p>

        <div className="text-3xl font-bold text-white mt-1.5 font-display">
          {formatINR(transaction.amount)}
        </div>

        <div className="mt-4 flex items-center justify-center gap-3 bg-[#121212] rounded-2xl p-3 border border-white/5">
          <LetterAvatar name={transaction.counterparty} size="sm" />
          <div className="text-left min-w-0">
            <p className="text-sm font-medium text-white truncate">{transaction.counterparty}</p>
            <p className="text-xs text-[#9AA0A6] truncate">{transaction.upiId}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
              isPaytm
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                : 'bg-[#1A73E8]/15 text-[#8AB4F8] border-[#1A73E8]/30'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isPaytm ? 'bg-sky-400' : 'bg-[#8AB4F8]'}`} />
            {isReceived ? `Received via ${transaction.paymentApp}` : `Paid via ${transaction.paymentApp}`}
          </span>
        </div>

        <div className="mt-5 bg-[#121212] rounded-2xl p-3.5 text-left space-y-2 text-xs border border-white/5">
          <div className="flex justify-between items-center">
            <span className="text-[#9AA0A6]">UPI Reference ID</span>
            <button
              onClick={copyRef}
              className="inline-flex items-center gap-1.5 text-white font-mono hover:text-[#8AB4F8] transition"
            >
              <span>{transaction.upiRef}</span>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#9AA0A6]" />}
            </button>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9AA0A6]">Timestamp</span>
            <span className="text-[#E8EAED]">{formatDateTime(transaction.timestamp)}</span>
          </div>
          {transaction.note && (
            <div className="flex justify-between gap-4">
              <span className="text-[#9AA0A6]">Note</span>
              <span className="text-[#E8EAED] truncate">{transaction.note}</span>
            </div>
          )}
        </div>

        <button
          onClick={onDone}
          className="mt-6 w-full py-3 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white font-semibold text-sm transition active:scale-[0.99]"
        >
          Done
        </button>
      </div>
    </div>
  );
}
