
import React from 'react';
import {
  Bot,
  CheckCircle2,
  XCircle,
  Sparkles,
  Clock,
  Upload,
  ShieldCheck,
} from 'lucide-react';

import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../utils/formatters';

// Translate AI-generated proposal content
function translateAgentText(value, isKannada) {
  if (!value || !isKannada) return value || '';

  const text = String(value);

  const exactTranslations = {
    'Human-in-the-loop': 'ಮಾನವ ಮೇಲ್ವಿಚಾರಣೆಯೊಂದಿಗೆ',
    'No AI proposals available': 'ಯಾವುದೇ AI ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ',
    'No AI action proposals are available right now.':
      'ಪ್ರಸ್ತುತ ಯಾವುದೇ AI ಕಾರ್ಯ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ.',
    'Upload your dataset or record business transactions to help the AI Agent generate useful suggestions.':
      'ಉಪಯುಕ್ತ ಸಲಹೆಗಳನ್ನು ನೀಡಲು AI ಸಹಾಯಕಕ್ಕೆ ನಿಮ್ಮ ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ವ್ಯಾಪಾರ ವಹಿವಾಟುಗಳನ್ನು ದಾಖಲಿಸಿ.',
    'Upload Dataset': 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    'Approved – Execution not connected':
      'ಅನುಮೋದಿಸಲಾಗಿದೆ – ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ',
    'Action approved. Operational execution is not connected yet.':
      'ಕಾರ್ಯವನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಆದರೆ ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಇನ್ನೂ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ.',
    'Action rejected by merchant.':
      'ವ್ಯಾಪಾರಿಯು ಈ ಕಾರ್ಯವನ್ನು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ.',
    'No AI action decisions recorded yet. Approve or reject a proposal above to record the decision in this history.':
      'ಇನ್ನೂ ಯಾವುದೇ AI ಕಾರ್ಯ ನಿರ್ಧಾರಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ. ಈ ಇತಿಹಾಸದಲ್ಲಿ ನಿರ್ಧಾರವನ್ನು ದಾಖಲಿಸಲು ಮೇಲಿನ ಸಲಹೆಯನ್ನು ಅನುಮೋದಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ.',
    'AI Action': 'AI ಕಾರ್ಯ',
    'Approved': 'ಅನುಮೋದಿಸಲಾಗಿದೆ',
    'Rejected': 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  };

  if (exactTranslations[text]) {
    return exactTranslations[text];
  }

  // Translate proposal categories
  const categoryTranslations = {
    MARKETING: 'ಮಾರ್ಕೆಟಿಂಗ್',
    PAYOUT: 'ಹಣ ವರ್ಗಾವಣೆ',
    REPORT: 'ವರದಿ',
    INVENTORY: 'ದಾಸ್ತಾನು',
    INVENTORY_MANAGEMENT: 'ದಾಸ್ತಾನು ನಿರ್ವಹಣೆ',
    SALES: 'ಮಾರಾಟ',
    CUSTOMER: 'ಗ್ರಾಹಕರು',
  };

  if (categoryTranslations[text.toUpperCase()]) {
    return categoryTranslations[text.toUpperCase()];
  }

  // Marketing proposal
  if (/Send 10% Christmas/i.test(text)) {
    return 'ಅತ್ಯುತ್ತಮ GPay ಮತ್ತು Paytm ಗ್ರಾಹಕರಿಗೆ 10% ಕ್ರಿಸ್ಮಸ್ ಮತ್ತು ಹೊಸ ವರ್ಷದ ವಿಶೇಷ ರಿಯಾಯಿತಿಯನ್ನು ನೀಡಿ.';
  }

  if (/Engages .* GPay and .* Paytm payers/i.test(text)) {
    const match = text.match(/Engages (\d+) GPay and (\d+) Paytm payers/i);
    if (match) {
      return `${match[1]} GPay ಮತ್ತು ${match[2]} Paytm ಗ್ರಾಹಕರನ್ನು ತಲುಪುತ್ತದೆ.`;
    }
  }

  // Payout proposal
  if (/Schedule ₹500 restock transfer/i.test(text)) {
    return 'ಪ್ರಮುಖ ದಾಸ್ತಾನು ಪೂರೈಕೆದಾರರಿಗೆ ₹500 ಮರುಪೂರೈಕೆ ಹಣ ವರ್ಗಾವಣೆಯನ್ನು ನಿಗದಿಪಡಿಸಿ.';
  }

  if (/Safely capped at/i.test(text)) {
    return 'ಲಭ್ಯವಿರುವ ಹಣದ ಹರಿವನ್ನು ಆಧರಿಸಿ ಸುರಕ್ಷಿತ ಮಿತಿಯಲ್ಲಿ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ.';
  }

  // Report proposal
  if (/Generate & archive Python EOD tax/i.test(text)) {
    return 'ದಿನಾಂಕದ ತೆರಿಗೆ ಮತ್ತು UPI ಹೊಂದಾಣಿಕೆಗಾಗಿ Python ದಿನಾಂತ್ಯದ ವರದಿಯನ್ನು ರಚಿಸಿ ಮತ್ತು ಸಂಗ್ರಹಿಸಿ.';
  }

  if (/Reconciles .* GPay/i.test(text)) {
    return 'GPay ಮತ್ತು Paytm ವಹಿವಾಟುಗಳು, ವಿಫಲ ಪಾವತಿಗಳು ಮತ್ತು ಅಸಾಮಾನ್ಯ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ.';
  }

  // Common impact labels
  if (/Estimated/i.test(text) && /repeat UPI orders/i.test(text)) {
    return 'UPI ಮರುಆರ್ಡರ್‌ಗಳಲ್ಲಿ ಅಂದಾಜು ಹೆಚ್ಚಳ';
  }

  if (/Prevents stockouts/i.test(text)) {
    return 'ದಾಸ್ತಾನು ಕೊರತೆಯನ್ನು ತಡೆಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ';
  }

  if (/Instant audit-ready summary/i.test(text)) {
    return 'ತಕ್ಷಣದ ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾದ ವರದಿ';
  }

  if (/event\(s\)/i.test(text)) {
    const count = text.match(/\d+/)?.[0] || '0';
    return `${count} ಘಟನೆಗಳು`;
  }

  return text;
}

export default function ActionAgentPanel({
  proposals = [],
  onOpenUpload,
}) {
  const {
    state,
    t,
    activeMerchant,
    handleAgentDecision,
    uiLang,
  } = useApp();

  const isKannada = uiLang === 'kn';

  const translate = (text) =>
    translateAgentText(text, isKannada);

  const merchantLogs = (state.agentAuditLogs || []).filter(
    (log) =>
      !activeMerchant ||
      !log.merchantId ||
      log.merchantId === activeMerchant.id
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">

      {/* AI ACTION PROPOSALS */}
      <section className="space-y-4 rounded-3xl border border-[#E1E7EF] bg-white p-5 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50">
              <Bot className="h-5 w-5 text-[#1A73E8]" />
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#202124]">
                {isKannada ? 'AI ಕಾರ್ಯ ಸಲಹೆಗಳು' : t('agentTitle')}
              </h3>

              <p className="mt-1 text-xs text-[#687385]">
                {isKannada
                  ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಸುಧಾರಿಸಲು AI ನೀಡುವ ಸಲಹೆಗಳು'
                  : t('agentSub')}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            {isKannada ? 'ಮಾನವ ಮೇಲ್ವಿಚಾರಣೆಯೊಂದಿಗೆ' : 'Human-in-the-loop'}
          </span>
        </div>

        {proposals.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] p-7 text-center">

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50">
              <Sparkles className="h-6 w-6 text-[#1A73E8]" />
            </div>

            <h4 className="text-sm font-semibold text-[#202124]">
              {isKannada
                ? 'ಯಾವುದೇ AI ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ'
                : 'No AI proposals available'}
            </h4>

            <p className="mx-auto max-w-md text-xs leading-relaxed text-[#687385]">
              {isKannada
                ? 'ಪ್ರಸ್ತುತ ಯಾವುದೇ AI ಕಾರ್ಯ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ. ಉಪಯುಕ್ತ ಸಲಹೆಗಳನ್ನು ಪಡೆಯಲು ನಿಮ್ಮ ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ವ್ಯಾಪಾರ ವಹಿವಾಟುಗಳನ್ನು ದಾಖಲಿಸಿ.'
                : 'No AI action proposals are available right now. Upload your dataset or record business transactions to help the AI Agent generate useful suggestions.'}
            </p>

            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1967D2] active:scale-95"
            >
              <Upload className="h-4 w-4" />
              {isKannada ? 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload Dataset'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">

            {proposals.map((prop) => {
              const decision = state.agentDecisions?.[prop.id];

              return (
                <div
                  key={prop.id}
                  className="space-y-3 rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4 transition hover:border-blue-200"
                >

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <div className="max-w-xl space-y-2">

                      <span className="inline-block rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#1A73E8]">
                        {translate(prop.type)}
                      </span>

                      <h4 className="text-sm font-semibold text-[#202124]">
                        {translate(prop.title)}
                      </h4>

                      <p className="text-xs leading-relaxed text-[#687385]">
                        {translate(prop.rationale)}
                      </p>
                    </div>

                    {prop.impact && (
                      <span className="whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
                        {translate(prop.impact)}
                      </span>
                    )}

                  </div>

                  {decision ? (
                    <div
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        decision === 'approved'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-[#E1E7EF] bg-white text-[#687385]'
                      }`}
                    >
                      {decision === 'approved' ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {isKannada
                              ? 'ಅನುಮೋದಿಸಲಾಗಿದೆ – ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ'
                              : 'Approved – Execution not connected'}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" />
                          <span>
                            {isKannada
                              ? 'ವ್ಯಾಪಾರಿಯಿಂದ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ'
                              : t('rejectedByMerchant')}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E1E7EF] pt-3">

                      <button
                        type="button"
                        onClick={() =>
                          handleAgentDecision(prop, 'approved')
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1967D2] active:scale-95"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isKannada ? 'ಅನುಮೋದಿಸಿ' : t('approveExecute')}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleAgentDecision(prop, 'rejected')
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-[#DCE3ED] bg-white px-4 py-2.5 text-xs font-medium text-[#202124] transition hover:border-rose-200 hover:bg-rose-50"
                      >
                        <XCircle className="h-4 w-4 text-rose-500" />
                        {isKannada ? 'ತಿರಸ್ಕರಿಸಿ' : t('reject')}
                      </button>

                    </div>
                  )}

                </div>
              );
            })}

          </div>
        )}
      </section>

      {/* EXECUTION AUDIT HISTORY */}
      <section className="space-y-4 rounded-3xl border border-[#E1E7EF] bg-white p-5 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-2">

          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50">
              <Clock className="h-4 w-4 text-[#1A73E8]" />
            </div>

            <h3 className="text-sm font-bold text-[#202124]">
              {isKannada ? 'AI ಕಾರ್ಯ ನಿರ್ಧಾರಗಳ ಇತಿಹಾಸ' : t('auditFeedTitle')}
            </h3>
          </div>

          <span className="rounded-full border border-[#E1E7EF] bg-[#F8FAFD] px-3 py-1 text-[11px] font-medium text-[#687385]">
            {isKannada
              ? `${merchantLogs.length} ಘಟನೆಗಳು`
              : `${merchantLogs.length} event(s)`}
          </span>

        </div>

        {merchantLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] px-4 py-7 text-center">

            <Clock className="mx-auto mb-2 h-6 w-6 text-[#929BA9]" />

            <p className="text-xs leading-relaxed text-[#687385]">
              {isKannada
                ? 'ಇನ್ನೂ ಯಾವುದೇ AI ಕಾರ್ಯ ನಿರ್ಧಾರಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ. ಈ ಇತಿಹಾಸದಲ್ಲಿ ನಿರ್ಧಾರವನ್ನು ದಾಖಲಿಸಲು ಮೇಲಿನ ಸಲಹೆಯನ್ನು ಅನುಮೋದಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ.'
                : 'No AI action decisions recorded yet. Approve or reject a proposal above to record the decision in this history.'}
            </p>

          </div>
        ) : (
          <div className="space-y-2.5">

            {merchantLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4 transition hover:border-blue-200"
              >

                <div className="min-w-0 flex-1 space-y-1.5">

                  <div className="flex items-center gap-2">

                    {log.decision === 'approved' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                    )}

                    <p className="truncate text-xs font-semibold text-[#202124]">
                      {translate(log.title || 'AI Action')}
                    </p>

                  </div>

                  <p className="pl-6 text-[11px] leading-relaxed text-[#687385]">
                    {translate(
                      log.executionNote ||
                      log.outcome ||
                      (log.decision === 'approved'
                        ? 'Action approved. Operational execution is not connected yet.'
                        : 'Action rejected by merchant.')
                    )}
                  </p>

                  <span
                    className={`ml-6 inline-block rounded-full px-2 py-1 text-[10px] font-semibold ${
                      log.decision === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {log.decision === 'approved'
                      ? (isKannada ? 'ಅನುಮೋದಿಸಲಾಗಿದೆ' : 'Approved')
                      : (isKannada ? 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ' : 'Rejected')}
                  </span>

                </div>

                <span className="shrink-0 whitespace-nowrap text-[10px] text-[#929BA9]">
                  {log.timestamp
                    ? formatDateTime(log.timestamp)
                    : ''}
                </span>

              </div>
            ))}

          </div>
        )}

      </section>
    </div>
  );
}
