
import React from 'react';
import {
  Sparkles,
  Wallet,
  CalendarHeart,
  PiggyBank,
  Upload,
} from 'lucide-react';

import {
  formatINR,
  formatShortDate,
} from '../../utils/formatters';

import { useApp } from '../../context/AppContext';
import { INDIAN_FESTIVALS } from '../../data/festivals';

function translateGrowthText(value, isKannada) {
  if (!value) return '';

  const text = String(value);

  // English display cleanup
    if (!isKannada) {
    const cleaned = text
      .replace(/Python statistical scan flagged/gi, 'Statistical analysis identified')
      .replace(/\bWorking Capital\b/gi, 'Business Funds')
      .replace(/\bInventory\b/gi, 'Stock')
      .replace(/\bPython\b/gi, '')
      // Remove any remaining Kannada characters from dynamic text.
      .replace(/[\u0C80-\u0CFF]+/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .trim();

    return cleaned || 'Business recommendation';
  }

  const exact = {
    'Stock Purchase Plan': 'ದಾಸ್ತಾನು ಖರೀದಿ ಯೋಜನೆ',
'Business Funds': 'ವ್ಯಾಪಾರದ ನಿಧಿ',
    'Business Restock Allocation': 'ವ್ಯಾಪಾರದ ಅಗತ್ಯಗಳಿಗಾಗಿ ಹಣದ ಹಂಚಿಕೆ',
    'Tax & Contingency Buffer': 'ತೆರಿಗೆ ಮತ್ತು ತುರ್ತು ನಿಧಿ',
    'Working Capital': 'ಕಾರ್ಯನಿರತ ಬಂಡವಾಳ',
    'Surplus Allocation': 'ಉಳಿಕೆ ಹಣದ ಹಂಚಿಕೆ',
    'Healthy Surplus': 'ಉತ್ತಮ ಹಣಕಾಸಿನ ಉಳಿಕೆ',
    'Tight Margin': 'ಕಡಿಮೆ ಲಾಭದ ಅಂತರ',
    'Deficit Watch': 'ಹಣಕಾಸಿನ ಕೊರತೆಯ ಎಚ್ಚರಿಕೆ',
    'Liquidity Deficit Watch': 'ಹಣದ ಕೊರತೆಯ ಎಚ್ಚರಿಕೆ',
    'Liquidity Alert': 'ನಗದು ಹರಿವಿನ ಎಚ್ಚರಿಕೆ',
    'Target Tracking': 'ಗುರಿ ಮೇಲ್ವಿಚಾರಣೆ',
    'Daily Target Gap Recovery': 'ದೈನಂದಿನ ಗುರಿ ಕೊರತೆ ಸರಿಪಡಿಸುವಿಕೆ',
    'Tighten Short-Term Outflows': 'ಅಲ್ಪಾವಧಿಯ ಹಣದ ಹೊರಹರಿವನ್ನು ನಿಯಂತ್ರಿಸಿ',
    'Low Customer Order Volume': 'ಗ್ರಾಹಕರ ಆರ್ಡರ್‌ಗಳ ಸಂಖ್ಯೆ ಕಡಿಮೆ',
    'No upcoming cultural or seasonal suggestions available.':
      'ಮುಂದಿನ ಸಾಂಸ್ಕೃತಿಕ ಅಥವಾ ಋತುಮಾನಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ.',
    'Upload Dataset': 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    'Now': 'ಈಗ',
    'Grocery': 'ದಿನಸಿ',
    'Retail': 'ಚಿಲ್ಲರೆ ವ್ಯಾಪಾರ',
    'Christmas': 'ಕ್ರಿಸ್‌ಮಸ್',
    'New Year': 'ಹೊಸ ವರ್ಷ',
    'New Year’s Eve': 'ಹೊಸ ವರ್ಷದ ಮುನ್ನಾದಿನ',
    'New Year\'s Eve': 'ಹೊಸ ವರ್ಷದ ಮುನ್ನಾದಿನ',
    'Diwali': 'ದೀಪಾವಳಿ',
    'Dhanteras': 'ಧನತೇರಸ್',
    'Pongal': 'ಸಂಕ್ರಾಂತಿ',
    'Makar Sankranti': 'ಮಕರ ಸಂಕ್ರಾಂತಿ',
    'Ugadi': 'ಯುಗಾದಿ',
    'Holi': 'ಹೋಳಿ',
    'Eid': 'ಈದ್',
    'Eid al-Fitr': 'ಈದ್ ಉಲ್ ಫಿತ್ರ್',
    'Eid al-Adha': 'ಬಕ್ರೀದ್',
    'Raksha Bandhan': 'ರಕ್ಷಾಬಂಧನ',
    'Ganesh Chaturthi': 'ಗಣೇಶ ಚತುರ್ಥಿ',
    'Navratri': 'ನವರಾತ್ರಿ',
    'Dussehra': 'ದಸರಾ',
    'Onam': 'ಓಣಂ',
    'Christmas Eve': 'ಕ್ರಿಸ್‌ಮಸ್ ಮುನ್ನಾದಿನ',
    'Good Friday': 'ಗುಡ್ ಫ್ರೈಡೇ',
  };

  if (exact[text]) return exact[text];

  let match = text.match(/^Only (\d+) sale(s)? today\.?$/i);

  if (match) {
    return `ಇಂದು ಕೇವಲ ${match[1]} ಮಾರಾಟವಾಗಿದೆ.`;
  }

  match = text.match(
    /^Only (\d+) incoming customer payment\(s\) recorded on (.+?)\s*[—–-]\s*too few orders for strong daily revenue\.?$/i
  );

  if (match) {
    return `${match[1]} ಗ್ರಾಹಕರಿಂದ ಬಂದ ಪಾವತಿಗಳು ಮಾತ್ರ ${match[2]} ರಂದು ದಾಖಲಾಗಿವೆ. ಉತ್ತಮ ದೈನಂದಿನ ಆದಾಯಕ್ಕಾಗಿ ಆರ್ಡರ್‌ಗಳ ಸಂಖ್ಯೆ ಸಾಕಾಗಿಲ್ಲ.`;
  }

  if (/^Drive more customer footfall/i.test(text)) {
    return 'ತ್ವರಿತ UPI ರಿಯಾಯಿತಿಯನ್ನು ನೀಡಿ ಹೆಚ್ಚಿನ ಗ್ರಾಹಕರನ್ನು ಆಕರ್ಷಿಸಿ ಅಥವಾ ಹೆಚ್ಚಿನ ಮಾರಾಟದ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ವಿವರವಾದ ವಿಶ್ಲೇಷಣೆಯನ್ನು ಪಡೆಯಿರಿ.';
  }

  if (/^Solution:/i.test(text)) {
    return `ಪರಿಹಾರ: ${translateGrowthText(text.replace(/^Solution:\s*/i, ''), true)}`;
  }

  // Business allocation
  match = text.match(
  /^Keep 40% of today's (.+?) sales \((.+?)\) for purchasing fast-selling (.+?) products\.?$/i
);

if (match) {
  return `ಇಂದಿನ ${match[1]} ಮಾರಾಟದ 40% (${match[2]}) ಅನ್ನು ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ${translateGrowthText(match[3], true)} ಉತ್ಪನ್ನಗಳನ್ನು ಖರೀದಿಸಲು ಮೀಸಲಿಡಿ.`;
}
  match = text.match(
  /^Set aside 20% of net cash flow \((.+?)\) for GST (?:&|and) bills, keeping (.+?) as free growth surplus\.?$/i
);

  if (match) {
    return `ಇಂದಿನ ${match[1]} ಹಣದ ಒಳಹರಿವಿನಿಂದ ಸುಮಾರು 40% (${match[2]}) ಅನ್ನು ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ಉತ್ಪನ್ನಗಳನ್ನು ಖರೀದಿಸಲು ಬಳಸಿ.`;
  }

  // Tax and contingency allocation
  match = text.match(
    /^Set aside 20% of net cash flow \((.+?)\) for GST & bills, keeping (.+?) as free growth surplus\.?$/i
  );

  if (match) {
    return `GST ಮತ್ತು ಬಿಲ್‌ಗಳಿಗಾಗಿ ನಿವ್ವಳ ನಗದು ಹರಿವಿನ 20% (${match[1]}) ಮೀಸಲಿಡಿ. ಉಳಿದ ${match[2]} ಅನ್ನು ವ್ಯಾಪಾರದ ಬೆಳವಣಿಗೆಗಾಗಿ ಉಳಿಸಿ.`;
  }

  match = text.match(
    /^Park 20% of net cash flow \((.+?)\) in a liquid reserve for GST\/utility dues, leaving (.+?) free surplus\.?$/i
  );

  if (match) {
    return `GST ಮತ್ತು ಉಪಯುಕ್ತತಾ ಬಿಲ್‌ಗಳಿಗಾಗಿ ನಿವ್ವಳ ನಗದು ಹರಿವಿನ 20% (${match[1]}) ಅನ್ನು ಮೀಸಲು ನಿಧಿಯಲ್ಲಿ ಇರಿಸಿ. ${match[2]} ಅನ್ನು ಉಳಿಕೆ ಹಣವಾಗಿ ಇರಿಸಿ.`;
  }

  // Liquidity deficit watch
  match = text.match(
    /^Outflows exceeded inflows by (.+?)\. Pause non-urgent payouts until incoming UPI volume recovers\.?$/i
  );

  if (match) {
    return `ಬಂದ ಹಣಕ್ಕಿಂತ ${match[1]} ಹೆಚ್ಚು ಖರ್ಚಾಗಿದೆ. ಹೊಸ UPI ಪಾವತಿಗಳು ಬರುವವರೆಗೆ ತುರ್ತಲ್ಲದ ಪಾವತಿಗಳನ್ನು ನಿಲ್ಲಿಸಿ.`;
  }

  // Negative cash flow
  match = text.match(
    /^Net cash flow is negative by (.+?)\. Defer discretionary vendor payouts until incoming UPI collections recover\.?$/i
  );

  if (match) {
    return `ನಿವ್ವಳ ನಗದು ಹರಿವು ${match[1]} ರಷ್ಟು ಋಣಾತ್ಮಕವಾಗಿದೆ. UPI ಹಣದ ಒಳಹರಿವು ಸುಧಾರಿಸುವವರೆಗೆ ಅನಗತ್ಯ ಪೂರೈಕೆದಾರರ ಪಾವತಿಗಳನ್ನು ಮುಂದೂಡಿ.`;
  }

  // Daily target
  match = text.match(
    /^You need (.+?) more to hit your (.+?) daily float target\. Focus on evening upsells\.?$/i
  );

  if (match) {
    return `ದೈನಂದಿನ ಗುರಿಯನ್ನು ತಲುಪಲು ಇನ್ನೂ ${match[1]} ಅಗತ್ಯವಿದೆ. ಸಂಜೆ ಹೆಚ್ಚುವರಿ ಮಾರಾಟದ ಮೇಲೆ ಗಮನಹರಿಸಿ.`;
  }

  // Festival and seasonal suggestions
  match = text.match(/^(.+?) offers?$/i);

  if (match && /discount|reward|festival/i.test(text)) {
    return `${text.replace(/offers?/i, 'ರಿಯಾಯಿತಿಗಳು')}`;
  }

  // Festival marketing advice
  if (/Target your slower/i.test(text)) {
    return text.replace(
      /Target your slower (.+?) window with time-bound (.+?) offers\.?/i,
      'ಕಡಿಮೆ ಮಾರಾಟವಿರುವ $1 ಸಮಯದಲ್ಲಿ $2 ವಿಶೇಷ ರಿಯಾಯಿತಿಗಳನ್ನು ನೀಡಿ.'
    );
  }

  if (/Highlight instant QR rewards/i.test(text)) {
    return 'ಹೆಚ್ಚು ವಹಿವಾಟು ನಡೆಸುವ ಗ್ರಾಹಕರಿಗೆ ತ್ವರಿತ QR ಬಹುಮಾನಗಳನ್ನು ನೀಡಿ ಮತ್ತು ಎರಡೂ ಪಾವತಿ ಆಪ್‌ಗಳನ್ನು ಪ್ರಚಾರ ಮಾಡಿ.';
  }

  if (/instant QR rewards/i.test(text)) {
    return 'ತ್ವರಿತ QR ಬಹುಮಾನಗಳನ್ನು ನೀಡಿ.';
  }

  if (/cross-promoting both apps/i.test(text)) {
    return 'ಎರಡೂ ಪಾವತಿ ಆಪ್‌ಗಳನ್ನು ಪ್ರಚಾರ ಮಾಡಿ.';
  }

  // Dynamic category and festival labels
  if (text.includes(' · ')) {
    return text
      .split(' · ')
      .map((part) => translateGrowthText(part, true))
      .join(' · ');
  }

  // Common festival demand drivers
  const phraseTranslations = {
    'Gift shopping': 'ಉಡುಗೊರೆ ಖರೀದಿ',
    'Gifting': 'ಉಡುಗೊರೆ ನೀಡುವುದು',
    'Family gatherings': 'ಕುಟುಂಬದ ಸಮಾರಂಭಗಳು',
    'Family celebrations': 'ಕುಟುಂಬದ ಆಚರಣೆಗಳು',
    'Shopping': 'ಖರೀದಿ',
    'Food and sweets': 'ಆಹಾರ ಮತ್ತು ಸಿಹಿತಿಂಡಿಗಳು',
    'Traditional shopping': 'ಸಾಂಪ್ರದಾಯಿಕ ಖರೀದಿ',
    'Travel': 'ಪ್ರಯಾಣ',
    'Decorations': 'ಅಲಂಕಾರಗಳು',
    'Clothing': 'ಬಟ್ಟೆಗಳು',
    'Electronics': 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ವಸ್ತುಗಳು',
    'Festive shopping': 'ಹಬ್ಬದ ಖರೀದಿ',
    'Religious purchases': 'ಧಾರ್ಮಿಕ ಖರೀದಿಗಳು',
    'Seasonal demand': 'ಋತುಮಾನಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಬೇಡಿಕೆ',
    'New Year celebrations': 'ಹೊಸ ವರ್ಷದ ಆಚರಣೆಗಳು',
    'Christmas shopping': 'ಕ್ರಿಸ್‌ಮಸ್ ಖರೀದಿ',
    'Food orders': 'ಆಹಾರದ ಆರ್ಡರ್‌ಗಳು',
  };

  if (phraseTranslations[text]) {
    return phraseTranslations[text];
  }

  // English category words
  const wordTranslations = {
    Grocery: 'ದಿನಸಿ',
    Retail: 'ಚಿಲ್ಲರೆ ವ್ಯಾಪಾರ',
    Food: 'ಆಹಾರ',
    Clothing: 'ಬಟ್ಟೆ',
    Electronics: 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ವಸ್ತುಗಳು',
    Marketing: 'ಮಾರ್ಕೆಟಿಂಗ್',
    Stock: 'ದಾಸ್ತಾನು',
    Sales: 'ಮಾರಾಟ',
    Customers: 'ಗ್ರಾಹಕರು',
    Christmas: 'ಕ್ರಿಸ್‌ಮಸ್',
    'New Year': 'ಹೊಸ ವರ್ಷ',
    Diwali: 'ದೀಪಾವಳಿ',
    Dhanteras: 'ಧನತೇರಸ್',
    Pongal: 'ಸಂಕ್ರಾಂತಿ',
    Ugadi: 'ಯುಗಾದಿ',
  };

  if (wordTranslations[text]) {
    return wordTranslations[text];
  }

  // High Outflow-to-Inflow Ratio
  if (text === 'High Outflow-to-Inflow Ratio') {
    return 'ಒಳಹರಿವಿಗೆ ಹೋಲಿಸಿದರೆ ಹೆಚ್ಚಿನ ವೆಚ್ಚದ ಪ್ರಮಾಣ';
  }

  match = text.match(/^(\d+%) expense ratio$/i);
  if (match) {
    return `${match[1]} ವೆಚ್ಚದ ಪ್ರಮಾಣ`;
  }

  match = text.match(
    /^Outflows \(₹([\d,]+)\) consumed (\d+%) of daily inflows \(₹([\d,]+)\)\.?$/i
  );

  if (match) {
    return `ಹೊರಹರಿವು (₹${match[1]}) ದೈನಂದಿನ ಒಳಹರಿವಿನ (₹${match[3]}) ${match[2]} ರಷ್ಟು ಬಳಸಿದೆ.`;
  }

  if (text === 'Stagger supplier payouts across two settlement cycles to preserve daily working float.') {
    return 'ದೈನಂದಿನ ಕಾರ್ಯಾಚರಣೆಗೆ ಅಗತ್ಯವಾದ ಹಣವನ್ನು ಉಳಿಸಿಕೊಳ್ಳಲು ಪೂರೈಕೆದಾರರ ಪಾವತಿಗಳನ್ನು ಎರಡು ಹಂತಗಳಲ್ಲಿ ಮಾಡಿ.';
  }

  // Shrinking Average Order Value
  if (text === 'Shrinking Average Order Value (AOV)') {
    return 'ಸರಾಸರಿ ಆರ್ಡರ್ ಮೌಲ್ಯ (AOV) ಕಡಿಮೆಯಾಗುತ್ತಿದೆ';
  }

  match = text.match(/^(-?\d+%) vs 14-day baseline$/i);
  if (match) {
    return `14 ದಿನಗಳ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ ${match[1]} ವ್ಯತ್ಯಾಸ`;
  }

  match = text.match(
    /^Day AOV \(₹([\d,]+)\) dropped below your 14-day average \(₹([\d,]+)\)\.?$/i
  );

  if (match) {
    return `ಇಂದಿನ ಸರಾಸರಿ ಆರ್ಡರ್ ಮೌಲ್ಯ (₹${match[1]}) ನಿಮ್ಮ 14 ದಿನಗಳ ಸರಾಸರಿ ಮೌಲ್ಯವಾದ (₹${match[2]}) ಕ್ಕಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`;
  }

  if (text === 'Promote add-on combos or minimum-bill UPI offers to increase basket value.') {
    return 'ಗ್ರಾಹಕರ ಖರೀದಿ ಮೊತ್ತವನ್ನು ಹೆಚ್ಚಿಸಲು ಹೆಚ್ಚುವರಿ ಉತ್ಪನ್ನಗಳ ಕಾಂಬೊ ಅಥವಾ ಕನಿಷ್ಠ ಬಿಲ್ ಮೊತ್ತದ UPI ಆಫರ್‌ಗಳನ್ನು ನೀಡಿ.';
  }

  // Declining Sales Window
  if (text === 'Declining Sales Window Around 11 PM') {
    return 'ರಾತ್ರಿ 11 ಗಂಟೆಯ ಸಮಯದಲ್ಲಿ ಮಾರಾಟ ಕಡಿಮೆಯಾಗುತ್ತಿದೆ';
  }

  match = text.match(/^₹([\d,]+) vs ₹([\d,]+) avg\/hr$/i);
  if (match) {
    return `ಪ್ರತಿ ಗಂಟೆಯ ಸರಾಸರಿ ₹${match[2]} ಗೆ ಹೋಲಿಸಿದರೆ ₹${match[1]}`;
  }

  match = text.match(
    /^(?:Python )?statistical scan flagged sharp hourly dips at (.+)\.?$/i
  );

  if (match) {
    return `ಸಂಖ್ಯಾಶಾಸ್ತ್ರೀಯ ವಿಶ್ಲೇಷಣೆಯು ${match[1]} ಸಮಯಗಳಲ್ಲಿ ಮಾರಾಟದಲ್ಲಿ ಗಮನಾರ್ಹ ಇಳಿಕೆಯನ್ನು ಗುರುತಿಸಿದೆ.`;
  }

  if (text === 'Launch targeted off-peak flash deals around 11 PM to recover slow-hour revenue.') {
    return 'ಕಡಿಮೆ ಮಾರಾಟವಾಗುವ ಸಮಯದ ಆದಾಯವನ್ನು ಹೆಚ್ಚಿಸಲು ರಾತ್ರಿ 11 ಗಂಟೆಯ ಸುಮಾರಿಗೆ ವಿಶೇಷ ರಿಯಾಯಿತಿ ಆಫರ್‌ಗಳನ್ನು ನೀಡಿ.';
  }

    // Elevated UPI Failure Rate
  if (text === 'Elevated UPI Failure Rate') {
    return 'UPI ಪಾವತಿ ವಿಫಲವಾಗುವ ಪ್ರಮಾಣ ಹೆಚ್ಚಾಗಿದೆ';
  }

  match = text.match(/^(\d+%) failed \((\d+)\)$/i);
  if (match) {
    return `${match[1]} ವಿಫಲವಾಗಿದೆ (${match[2]})`;
  }

    match = text.match(
    /^(\d+) of (\d+) UPI attempts failed due to bank\/network errors\.?$/i
  );

  if (match) {
    return `${match[1]}ರಲ್ಲಿ ${match[2]} UPI ಪಾವತಿ ಪ್ರಯತ್ನಗಳು ಬ್ಯಾಂಕ್ ಅಥವಾ ನೆಟ್‌ವರ್ಕ್ ಸಮಸ್ಯೆಯಿಂದ ವಿಫಲವಾಗಿವೆ.`;
  }

  if (text === 'Keep both Google Pay and Paytm backup QR standees visible at checkout.') {
    return 'ಪಾವತಿ ಸಮಯದಲ್ಲಿ Google Pay ಮತ್ತು Paytm ಎರಡರ ಪರ್ಯಾಯ QR ಕೋಡ್‌ಗಳನ್ನು ಗ್ರಾಹಕರಿಗೆ ಕಾಣುವಂತೆ ಇರಿಸಿ.';
  }

  // Daily Revenue Below 14-Day Trend
  if (text === 'Daily Revenue Below 14-Day Trend') {
    return 'ದೈನಂದಿನ ಆದಾಯವು 14 ದಿನಗಳ ಸರಾಸರಿಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ';
  }

  match = text.match(/^(-?\d+%) vs avg day$/i);
  if (match) {
    return `ದೈನಂದಿನ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ ${match[1]} ವ್ಯತ್ಯಾಸ`;
  }

  match = text.match(
    /^Inflows \(₹([\d,]+)\) trailed your 14-day daily average \(₹([\d,]+)\)\.?$/i
  );

  if (match) {
    return `ಹಣದ ಒಳಹರಿವು (₹${match[1]}) 14 ದಿನಗಳ ದೈನಂದಿನ ಸರಾಸರಿ (₹${match[2]}) ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`;
  }

  if (text === 'Trigger a repeat-customer offer across Google Pay and Paytm buyers.') {
    return 'Google Pay ಮತ್ತು Paytm ಮೂಲಕ ಪಾವತಿಸುವ ಹಳೆಯ ಗ್ರಾಹಕರಿಗೆ ಮತ್ತೆ ಖರೀದಿಸಲು ವಿಶೇಷ ಆಫರ್ ನೀಡಿ.';
  }

  // Average Bill Value
  if (text === 'Shrinking Average Bill Value') {
    return 'ಸರಾಸರಿ ಬಿಲ್ ಮೌಲ್ಯದಲ್ಲಿ ಇಳಿಕೆ';
  }

  match = text.match(/^(-?\d+%) vs 14-day average$/i);
  if (match) {
    return `14 ದಿನಗಳ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದರೆ ${match[1]} ವ್ಯತ್ಯಾಸ`;
  }

  match = text.match(
    /^Today's average bill ₹([\d,]+), below the 14-day average ₹([\d,]+)\.?$/i
  );

  if (match) {
    return `ಇಂದಿನ ಸರಾಸರಿ ಬಿಲ್ ₹${match[1]}, 14 ದಿನಗಳ ಸರಾಸರಿ ₹${match[2]} ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`;
  }

  // Declining Sales Window
  match = text.match(/^Declining Sales Window Around (.+)$/i);
  if (match) {
    return `${match[1]} ಸಮಯದಲ್ಲಿ ಮಾರಾಟ ಕಡಿಮೆಯಾಗುತ್ತಿದೆ`;
  }

  match = text.match(/^₹([\d,]+) vs ₹([\d,]+) hourly avg$/i);
  if (match) {
    return `ಗಂಟೆಯ ಸರಾಸರಿ ₹${match[2]} ಗೆ ಹೋಲಿಸಿದರೆ ₹${match[1]}`;
  }

  match = text.match(
    /^Statistical analysis identified sharp hourly sales dips at (.+)\.?$/i
  );

  if (match) {
    return `ಸಂಖ್ಯಾಶಾಸ್ತ್ರೀಯ ವಿಶ್ಲೇಷಣೆಯು ${match[1]} ಸಮಯದಲ್ಲಿ ಮಾರಾಟದಲ್ಲಿ ಗಮನಾರ್ಹ ಇಳಿಕೆಯನ್ನು ಗುರುತಿಸಿದೆ.`;
  }

  match = text.match(
    /^Offer special discounts at (.+?) to increase sales\.?$/i
  );

  if (match) {
    return `ಮಾರಾಟ ಹೆಚ್ಚಿಸಲು ${match[1]} ಸಮಯದಲ್ಲಿ ವಿಶೇಷ ರಿಯಾಯಿತಿಗಳನ್ನು ನೀಡಿ.`;
  }

  // Translate English text following ಪರಿಹಾರ:
  match = text.match(/^ಪರಿಹಾರ:\s*(.+)$/i);

  if (match) {
    return `ಪರಿಹಾರ: ${translateGrowthText(match[1], true)}`;
  }

  return text;
}

export default function GrowthAndAdvisory({
  merchant,
  selectedDate,
  dailyMetrics,
  advisory,
  culturalSuggestions,
  onOpenUpload,
}) {
  const { t, uiLang } = useApp();

  const isKannada = uiLang === 'kn';

  const translateGrowth = (value) =>
    translateGrowthText(value, isKannada);

  // LIGHT THEME STYLES

  const sectionStyle =
    'rounded-3xl border border-[#E1E7EF] bg-white p-5 space-y-4 shadow-sm';

  const innerCardStyle =
    'rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4';

  const headingStyle =
    'text-sm font-semibold text-[#202124]';

  const mutedStyle =
    'text-xs text-[#687385]';

  // ENGLISH FESTIVAL DATA
  // Do not display Kannada festival data in English mode.

  const displaySuggestions = (culturalSuggestions || [])
    .map((item) => {
      if (isKannada) return item;

      const englishFestival = INDIAN_FESTIVALS.find(
        (festival) =>
          festival.month === item.month &&
          festival.day === item.day
      );

      if (!englishFestival) return null;

      let tailoredTip = englishFestival.actionPlaybook;

      if (dailyMetrics?.slowestActiveHour) {
        tailoredTip += ` Target your slower ${dailyMetrics.slowestActiveHour.hourLabel} window with time-bound ${englishFestival.name} offers.`;
      }

      const split = dailyMetrics?.sourceSplit;

      if (split?.paytmCount > 0 && split?.gpayCount > 0) {
        const topApp =
          split.gpayAmount >= split.paytmAmount
            ? 'Google Pay'
            : 'Paytm';

        tailoredTip += ` Highlight instant QR rewards for your leading ${topApp} audience while cross-promoting both apps.`;
      }

      return {
        ...item,
        name: englishFestival.name,
        season: englishFestival.season,
        demandDrivers: englishFestival.demandDrivers,
        tailoredTip,
        categoryFocus: `${merchant?.category || 'Retail'} · ${englishFestival.season}`,
      };
    })
    .filter(Boolean);

  return (
    <div className="space-y-5">

      {/* REAL-TIME CASH FLOW & FINANCIAL ADVISORY */}

      <section className={sectionStyle}>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2.5">

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50">
              <Wallet className="h-5 w-5 text-emerald-600" />
            </div>

            <div>
              <h3 className={headingStyle}>
                {t('cashFlowAdvisory')}
              </h3>

              <p className={mutedStyle}>
                {formatShortDate(selectedDate)}
              </p>
            </div>

          </div>

          {advisory && (
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                advisory.healthLabel === 'Healthy Surplus'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : advisory.healthLabel === 'Tight Margin'
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {translateGrowth(advisory.healthLabel)}
            </span>
          )}

        </div>

        {/* NO ADVISORY DATA */}

        {!advisory ? (

          <div className="space-y-3 rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] p-6 text-center">

            <PiggyBank className="mx-auto h-7 w-7 text-[#929BA9]" />

            <p className="text-xs leading-relaxed text-[#687385]">
              {isKannada
                ? 'ನೈಜ ನಗದು ಹರಿವಿನ ಹಂಚಿಕೆ ಮತ್ತು ವ್ಯಾಪಾರದ ಖರ್ಚಿನ ಸಲಹೆಗಳನ್ನು ಪಡೆಯಲು ನಿಮ್ಮ ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ವಹಿವಾಟುಗಳನ್ನು ದಾಖಲಿಸಿ.'
                : 'Load your dataset or log live transactions to generate real cash-flow allocation and stock budgeting advice.'}
            </p>

            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1967D2]"
            >
              <Upload className="h-3.5 w-3.5" />

              <span>
                {isKannada ? 'ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload Dataset'}
              </span>
            </button>

          </div>

        ) : (

          <>

            {/* FINANCIAL METRICS */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              <div className={innerCardStyle}>
                <p className={mutedStyle}>
                  {t('dailyInflows')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-emerald-600">
                  {formatINR(dailyMetrics.inflowTotal)}
                </p>
              </div>

              <div className={innerCardStyle}>
                <p className={mutedStyle}>
                  {t('supplierPayouts')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-rose-600">
                  {formatINR(dailyMetrics.outflowTotal)}
                </p>
              </div>

              <div className={innerCardStyle}>
                <p className={mutedStyle}>
                  {t('netProfit')}
                </p>

                <p className="mt-2 font-display text-base font-bold text-[#202124]">
                  {formatINR(dailyMetrics.netCashFlow, {
                    showSign: true,
                  })}
                </p>
              </div>

            </div>

            {/* DAILY TARGET PROGRESS */}

            {advisory.targetProgressPct !== null && (

              <div className={innerCardStyle}>

                <div className="mb-2 flex items-center justify-between gap-2 text-xs">

                  <span className="text-[#687385]">
                    {t('dailyTargetProgress')}
                  </span>

                  <span className="font-semibold text-[#202124]">
                    {advisory.targetProgressPct}% of{' '}
                    {formatINR(advisory.target)}
                  </span>

                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]">

                  <div
                    className="h-full rounded-full bg-[#1A73E8] transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        advisory.targetProgressPct
                      )}%`,
                    }}
                  />

                </div>

              </div>

            )}

            {/* FINANCIAL RECOMMENDATIONS */}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

              {advisory.recommendations.map((rec) => (

                <div
                  key={rec.title}
                  className={`${innerCardStyle} space-y-2 transition hover:border-[#93B8F5]`}
                >

                  <div className="flex items-center justify-between gap-2">

                    <span className="text-xs font-semibold text-[#202124]">
                      {translateGrowth(rec.title)}
                    </span>

                    <span className="text-xs font-bold text-[#1A73E8]">
                      {rec.amount}
                    </span>

                  </div>

                  <p className="text-xs leading-relaxed text-[#687385]">
                    {translateGrowth(rec.detail)}
                  </p>

                  <span className="inline-block rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#1A73E8]">
                    {translateGrowth(rec.tag)}
                  </span>

                </div>

              ))}

            </div>

          </>

        )}

      </section>

      {/* AI GROWTH & CULTURAL SUGGESTIONS */}

      <section className={sectionStyle}>

        <div className="flex items-center gap-2.5">

          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F0FE]">
            <CalendarHeart className="h-5 w-5 text-[#1A73E8]" />
          </div>

          <div>

            <h3 className={headingStyle}>
              {t('festivalPlaybook')}
            </h3>

            <p className="text-xs text-[#687385]">

              {isKannada ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರಕ್ಕೆ ಅನುಗುಣವಾಗಿ' : 'Tailored for'}

              {' '}

              <span className="font-medium text-[#202124]">
                {isKannada
                  ? translateGrowth(merchant?.category || 'Retail')
                  : merchant?.category || 'your business'}
              </span>

              {' '}

              {isKannada
                ? 'ಮುಂಬರುವ ಸ್ಥಳೀಯ ಹಬ್ಬಗಳು ಮತ್ತು ಋತುಮಾನಕ್ಕೆ ಅನುಗುಣವಾದ ಸಲಹೆಗಳು'
                : 'around upcoming local festivals, rituals & seasonal rushes'}

            </p>

          </div>

        </div>

        {/* FESTIVAL SUGGESTION CARDS */}

        {displaySuggestions.length > 0 ? (

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">

            {displaySuggestions.map((item) => (

              <div
                key={item.name}
                className="flex flex-col justify-between space-y-3 rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-4 transition hover:border-[#93B8F5]"
              >

                <div className="space-y-2">

                  <div className="flex items-start justify-between gap-2">

                    <h4 className="text-sm font-semibold leading-snug text-[#202124]">
                      {translateGrowth(item.name)}
                    </h4>

                    <span className="whitespace-nowrap rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-2 py-1 text-[10px] font-semibold text-[#1A73E8]">

                      {item.daysAway === 0
                        ? (isKannada ? 'ಈಗ' : 'Now')
                        : isKannada
                          ? `${item.daysAway} ದಿನಗಳಲ್ಲಿ`
                          : `${item.daysAway}d away`}

                    </span>

                  </div>

                  <p className="text-[11px] text-[#687385]">
  {translateGrowth(item.targetDateLabel)} · {translateGrowth(item.categoryFocus)}
</p>

                  {/* DEMAND DRIVERS */}

                  <div className="flex flex-wrap gap-1.5 pt-1">

                    {item.demandDrivers.map((driver) => (

                      <span
                        key={driver}
                        className="rounded-md border border-[#E1E7EF] bg-white px-2 py-1 text-[10px] text-[#687385]"
                      >
                        {translateGrowth(driver)}
                      </span>

                    ))}

                  </div>

                </div>

                {/* AI SUGGESTION */}

                <div className="flex gap-2 rounded-xl border border-[#D2E3FC] bg-[#E8F0FE] p-3 text-xs leading-relaxed text-[#344563]">

                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8]" />

                  <span>
                    {translateGrowth(item.tailoredTip)}
                  </span>

                </div>

              </div>

            ))}

          </div>

        ) : (

          <div className="rounded-2xl border border-dashed border-[#DCE3ED] bg-[#F8FAFD] py-8 text-center">

            <CalendarHeart className="mx-auto mb-2 h-6 w-6 text-[#929BA9]" />

            <p className="text-sm text-[#687385]">
              {isKannada
                ? 'ಮುಂದಿನ ಸಾಂಸ್ಕೃತಿಕ ಅಥವಾ ಋತುಮಾನಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಸಲಹೆಗಳು ಲಭ್ಯವಿಲ್ಲ.'
                : 'No upcoming cultural or seasonal suggestions available.'}
            </p>

          </div>

        )}

      </section>

    </div>
  );
}
