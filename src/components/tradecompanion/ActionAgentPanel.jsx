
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

function cleanKannadaAgentText(value) {
  return String(value || '')
    .replace(/\bPython\b/gi, '')
    .replace(/\bInventory Management\b/gi, 'ದಾಸ್ತಾನು ನಿರ್ವಹಣೆ')
    .replace(/\bInventory\b/gi, 'ದಾಸ್ತಾನು')
    .replace(/\bStock Management\b/gi, 'ದಾಸ್ತಾನು ನಿರ್ವಹಣೆ')
    .replace(/\bStock\b/gi, 'ದಾಸ್ತಾನು')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
function cleanEnglishAgentText(value) {
  return String(value || '')
    .replace(/\bPython\b/gi, '')
    .replace(/\bInventory Management\b/gi, 'Stock Management')
    .replace(/\bInventory\b/gi, 'Stock')
    .replace(/[\u0C80-\u0CFF]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

// Translate AI-generated proposal content
function translateAgentText(value, isKannada) {
  if (!value) return '';

  const text = String(value);
  let match;

  // ENGLISH MODE: Convert Kannada content into English
  if (!isKannada) {
    // Marketing title
    match = text.match(
      /^ಟಾಪ್\s*(\d+)\s*GPay ಮತ್ತು Paytm ಗ್ರಾಹಕ ವಿಭಾಗಗಳಿಗೆ 10%\s*(.+?) ವಿಶೇಷ ರಿಯಾಯಿತಿಯನ್ನು ಕಳುಹಿಸಿ\.?$/i
    );

    if (match) {
      return `Send a 10% ${match[2]} offer to the top ${match[1]} GPay and Paytm customer segments.`;
    }

    // Mixed Kannada-English marketing title
    if (/ದೀಪಾವಳಿ.*ಧನತೇರಸ್/i.test(text)) {
      return 'Send a 10% Diwali and Dhanteras offer to the top 3 GPay and Paytm customer segments.';
    }

    // Marketing rationale
    match = text.match(
      /^ಕಡಿಮೆ ಮಾರಾಟವಿರುವ ಸಮಯವಾದ\s*(.+?)\s*\((.+?)\)\s*ನಲ್ಲಿ ಗ್ರಾಹಕರ ಖರೀದಿಯನ್ನು ಹೆಚ್ಚಿಸಲು ಈ ಸಲಹೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ\.?$/i
    );

    if (match) {
      return `This suggestion helps increase customer purchases during your slowest active window (${match[1]} at ${match[2]}).`;
    }

    // Payout title
    match = text.match(
  /^(.+?) ಗೆ (₹[\d,]+) (?:ದಾಸ್ತಾನು ಮರುಪೂರೈಕೆ|ಸ್ಟಾಕ್ ಖರೀದಿ) ಹಣ ವರ್ಗಾವಣೆಯನ್ನು ನಿಗದಿಪಡಿಸಿ\.?$/i
);

    if (match) {
      return `Schedule ${match[2]} restock transfer to ${match[1]}.`;
    }

    // Payout rationale
    match = text.match(
      /^ನಿವ್ವಳ ನಗದು ಹರಿವಿನ ಮೇಲೆ ಒತ್ತಡ ಉಂಟುಮಾಡದೆ, (.+?) ರ ಹಣದ ಒಳಹರಿವಿನ ಸುಮಾರು (\d+)% \((.+?)\) ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಹಂಚಿಕೆ ಮಾಡಲಾಗಿದೆ\.?$/i
    );

    if (match) {
      return `Safely allocated approximately ${match[2]}% of ${match[1]} inflows (${match[3]}) without straining net cash flow.`;
    }

    if (/ಲಭ್ಯವಿರುವ ಹಣದ ಹರಿವನ್ನು ಆಧರಿಸಿ ಸುರಕ್ಷಿತ ಮಿತಿಯಲ್ಲಿ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ/i.test(text)) {
      return 'Safely capped based on available cash flow.';
    }

    // Payout impact
    match = text.match(
      /^(.+?) ಮುನ್ನ ದಾಸ್ತಾನು ಕೊರತೆಯನ್ನು ತಡೆಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ\.?$/i
    );

    if (match) {
      return `Helps prevent stockouts ahead of ${match[1]}.`;
    }

    if (/ದಾಸ್ತಾನು ಕೊರತೆಯನ್ನು ತಡೆಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ/i.test(text)) {
      return 'Helps prevent stock shortages.';
    }

    // Report title
    match = text.match(
      /^(.+?) ದಿನಾಂಕದ ತೆರಿಗೆ ಮತ್ತು UPI ಹೊಂದಾಣಿಕೆಗಾಗಿ (?:Python )?ದಿನಾಂತ್ಯದ ವರದಿಯನ್ನು ರಚಿಸಿ ಮತ್ತು ಸಂಗ್ರಹಿಸಿ\.?$/i
    );

    if (match) {
      return `Generate and archive the EOD tax and UPI reconciliation report for ${match[1]}.`;
    }

    // Report explanation
    if (/GPay ಮತ್ತು Paytm ವಹಿವಾಟುಗಳು.*ವಿಫಲ ಪಾವತಿಗಳು/i.test(text)) {
      return 'Reconciles GPay and Paytm transactions, failed payments and unusual records.';
    }

    if (/ತಕ್ಷಣದ ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾದ ವರದಿ/i.test(text)) {
      return 'Instant audit-ready summary.';
    }

    if (/UPI ಮರುಆರ್ಡರ್‌ಗಳಲ್ಲಿ ಅಂದಾಜು ಹೆಚ್ಚಳ/i.test(text)) {
      return 'Estimated increase in repeat UPI orders.';
    }

    // General Kannada labels
    const kannadaToEnglish = {
      'ಮಾನವ ಮೇಲ್ವಿಚಾರಣೆಯೊಂದಿಗೆ': 'Human-in-the-loop',
      'ಯಾವುದೇ AI ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ': 'No AI proposals available',
      'ಪ್ರಸ್ತುತ ಯಾವುದೇ AI ಕಾರ್ಯ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ.':
        'No AI action proposals are available right now.',
      'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ': 'Upload Dataset',
      'ಅನುಮೋದಿಸಲಾಗಿದೆ': 'Approved',
      'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ': 'Rejected',
      'ಹಣ ವರ್ಗಾವಣೆ': 'Payout',
      'ವರದಿ': 'Report',
      'ಮಾರ್ಕೆಟಿಂಗ್': 'Marketing',
      'ದಾಸ್ತಾನು': 'Stock',
      'ದಾಸ್ತಾನು ನಿರ್ವಹಣೆ': 'Stock Management',
      'ಗ್ರಾಹಕರು': 'Customers',
      'ಮಾರಾಟ': 'Sales',
      'AI ಕಾರ್ಯ': 'AI Action',
      'ತಕ್ಷಣದ ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾದ ವರದಿ':
        'Instant audit-ready summary',
      'ವ್ಯಾಪಾರಿಯು ಈ ಕಾರ್ಯವನ್ನು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ.':
        'Action rejected by merchant.',
      'ಕಾರ್ಯವನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಆದರೆ ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಇನ್ನೂ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ.':
        'Action approved. Operational execution is not connected yet.',
      'ಅನುಮೋದಿಸಲಾಗಿದೆ – ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ':
        'Approved – Execution not connected',
    };

    if (kannadaToEnglish[text]) {
      return kannadaToEnglish[text];
    }

    // Kannada event count
    match = text.match(/^(\d+)\s*ಘಟನೆಗಳು$/);

    if (match) {
      return `${match[1]} event(s)`;
    }

    return cleanEnglishAgentText(text) || 'Business recommendation';
  }

  // KANNADA MODE

  // Dynamic marketing title — supports festival names
  match = text.match(
    /^Send (?:a )?10% (.+?) offer to (?:the )?top (\d+) GPay and Paytm customer segments\.?$/i
  );

  if (match) {
    return `ಟಾಪ್ ${match[2]} GPay ಮತ್ತು Paytm ಗ್ರಾಹಕ ವಿಭಾಗಗಳಿಗೆ 10% ${match[1]} ವಿಶೇಷ ರಿಯಾಯಿತಿಯನ್ನು ಕಳುಹಿಸಿ.`;
  }

  // Alternative marketing title format
  match = text.match(
    /^Send a 10% (.+?) offer to the top (\d+) GPay and Paytm customer segments\.?$/i
  );

  if (match) {
    return `ಟಾಪ್ ${match[2]} GPay ಮತ್ತು Paytm ಗ್ರಾಹಕ ವಿಭಾಗಗಳಿಗೆ 10% ${match[1]} ವಿಶೇಷ ರಿಯಾಯಿತಿಯನ್ನು ಕಳುಹಿಸಿ.`;
  }

  // Mixed Kannada-English marketing title
  if (/ದೀಪಾವಳಿ.*ಧನತೇರಸ್/i.test(text)) {
    return 'ಟಾಪ್ 3 GPay ಮತ್ತು Paytm ಗ್ರಾಹಕ ವಿಭಾಗಗಳಿಗೆ 10% ದೀಪಾವಳಿ ಮತ್ತು ಧನತೇರಸ್ ವಿಶೇಷ ರಿಯಾಯಿತಿಯನ್ನು ಕಳುಹಿಸಿ.';
  }

  // Marketing rationale
  match = text.match(
    /^Targets your slowest active window \((.+?) at (.+?)\) to lift off-peak conversions\.?$/i
  );

  if (match) {
    return `ಕಡಿಮೆ ಮಾರಾಟವಿರುವ ಸಮಯವಾದ ${match[1]} (${match[2]}) ನಲ್ಲಿ ಗ್ರಾಹಕರ ಖರೀದಿಯನ್ನು ಹೆಚ್ಚಿಸಲು ಈ ಸಲಹೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.`;
  }

  // Alternative marketing rationale
  match = text.match(
    /^This suggestion helps increase customer purchases during your slowest active window \((.+?) at (.+?)\)\.?$/i
  );

  if (match) {
    return `ಕಡಿಮೆ ಮಾರಾಟವಿರುವ ಸಮಯವಾದ ${match[1]} (${match[2]}) ನಲ್ಲಿ ಗ್ರಾಹಕರ ಖರೀದಿಯನ್ನು ಹೆಚ್ಚಿಸಲು ಈ ಸಲಹೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.`;
  }

  // Dynamic payout title — supports stock purchase and restock wording
  match = text.match(
    /^Schedule (₹[\d,]+) (?:restock|stock purchase) transfer to (.+)$/i
  );

  if (match) {
    return `${match[2]} ಗೆ ${match[1]} ಸ್ಟಾಕ್ ಖರೀದಿ ಹಣ ವರ್ಗಾವಣೆಯನ್ನು ನಿಗದಿಪಡಿಸಿ.`;
  }

  // Payout rationale
  match = text.match(
    /^Allocated safely at ~(\d+)% of (.+?) inflows \((.+?)\) without straining net liquidity\.?$/i
  );

  if (match) {
    return `ನಿವ್ವಳ ನಗದು ಹರಿವಿನ ಮೇಲೆ ಒತ್ತಡ ಉಂಟುಮಾಡದೆ, ${match[2]} ರ ಹಣದ ಒಳಹರಿವಿನ ಸುಮಾರು ${match[1]}% (${match[3]}) ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಹಂಚಿಕೆ ಮಾಡಲಾಗಿದೆ.`;
  }

  // Alternative payout rationale
  match = text.match(
    /^Safely capped at ~(\d+)% of (.+?) settled inflows \((.+?)\)\.?$/i
  );

  if (match) {
    return `ಲಭ್ಯವಿರುವ ಹಣದ ಒಳಹರಿವಿನ ಸುಮಾರು ${match[1]}% (${match[3]}) ಮಿತಿಯಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ.`;
  }

  // General payout rationale
  if (/^Safely capped at/i.test(text)) {
    return 'ಲಭ್ಯವಿರುವ ಹಣದ ಹರಿವನ್ನು ಆಧರಿಸಿ ಸುರಕ್ಷಿತ ಮಿತಿಯಲ್ಲಿ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ.';
  }

  if (/ಲಭ್ಯವಿರುವ ಹಣದ ಹರಿವನ್ನು ಆಧರಿಸಿ/i.test(text)) {
    return 'ಲಭ್ಯವಿರುವ ಹಣದ ಹರಿವನ್ನು ಆಧರಿಸಿ ಸುರಕ್ಷಿತ ಮಿತಿಯಲ್ಲಿ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ.';
  }

  // Payout impact — supports both older and newer wording
  match = text.match(
    /^(?:Prevents stockouts ahead of|Helps prevent stock shortages ahead of) (.+)$/i
  );

  if (match) {
    return `${match[1]} ಹಬ್ಬದ ಮೊದಲು ಸರಕು ಕೊರತೆಯಾಗುವುದನ್ನು ತಡೆಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.`;
  }

  if (/Helps prevent stock shortages/i.test(text)) {
    return 'ಸರಕು ಕೊರತೆಯಾಗುವುದನ್ನು ತಡೆಯಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.';
  }

  // Report title — supports daily and EOD formats
  match = text.match(
    /^Generate (?:&|and) archive (?:Python )?(?:EOD|daily) tax (?:&|and) UPI reconciliation for (.+)$/i
  );

  if (match) {
    return `${match[1]} ದಿನಾಂಕದ ದೈನಂದಿನ ತೆರಿಗೆ ಮತ್ತು UPI ಹೊಂದಾಣಿಕೆ ವರದಿಯನ್ನು ಸಿದ್ಧಪಡಿಸಿ ಸಂಗ್ರಹಿಸಿ.`;
  }

  // Report explanation
  if (/^Reconciles .*GPay/i.test(text)) {
    return 'GPay ಮತ್ತು Paytm ವಹಿವಾಟುಗಳು, ವಿಫಲ ಪಾವತಿಗಳು ಮತ್ತು ಅಸಾಮಾನ್ಯ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ.';
  }

  // Marketing audience explanation
  match = text.match(
    /^Engages (\d+) GPay and (\d+) Paytm payers/i
  );

  if (match) {
    return `${match[1]} GPay ಮತ್ತು ${match[2]} Paytm ಗ್ರಾಹಕರನ್ನು ತಲುಪುತ್ತದೆ.`;
  }

  // Exact translations
  const exactTranslations = {
    'Human-in-the-loop': 'ಮಾನವ ಮೇಲ್ವಿಚಾರಣೆಯೊಂದಿಗೆ',
    'No AI proposals available': 'ಯಾವುದೇ AI ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ',
    'No AI action proposals are available right now.':
      'ಪ್ರಸ್ತುತ ಯಾವುದೇ AI ಕಾರ್ಯ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ.',
    'Upload Dataset': 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    'Approved – Execution not connected':
      'ಅನುಮೋದಿಸಲಾಗಿದೆ – ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ',
    'Action approved. Operational execution is not connected yet.':
      'ಕಾರ್ಯವನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಆದರೆ ಕಾರ್ಯಗತಗೊಳಿಸುವ ವ್ಯವಸ್ಥೆ ಇನ್ನೂ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ.',
    'Action rejected by merchant.':
      'ವ್ಯಾಪಾರಿಯು ಈ ಕಾರ್ಯವನ್ನು ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ.',
    'AI Action': 'AI ಕಾರ್ಯ',
    'Approved': 'ಅನುಮೋದಿಸಲಾಗಿದೆ',
    'Rejected': 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
    'Instant audit-ready summary':
      'ತಕ್ಷಣದ ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾದ ವರದಿ',
  };

  if (exactTranslations[text]) {
    return exactTranslations[text];
  }

  // Common impact labels
  if (/Est\.?/i.test(text) && /repeat UPI orders/i.test(text)) {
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

  // Category translations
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

  return isKannada
    ? (cleanKannadaAgentText(text) || 'ವ್ಯಾಪಾರ ಸಲಹೆ')
    : (cleanEnglishAgentText(text) || 'Business recommendation');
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
