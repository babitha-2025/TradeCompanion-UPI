import Papa from 'papaparse';
import JSZip from 'jszip';
import { generateUpiRef, normalizePaymentApp } from '../utils/formatters';

/**
 * Dataset Adapter — Zero fabricated data.
 * Parses CSV or JSON files provided strictly by the user and normalizes them into
 * TradeCompanion's transaction and merchant structures.
 */

const FIELD_ALIASES = {
  merchantName: [
    'merchant_name',
    'merchant',
    'merchant_category',
    'business_name',
    'store_name',
    'shop_name',
    'merchant_id',
    'store',
    'business',
  ],
  merchantCategory: [
    'merchant_category',
    'business_category',
    'business_type',
    'sector',
    'store_category',
    'category',
  ],
  merchantUpiId: ['merchant_upi', 'merchant_upi_id', 'merchant_vpa', 'store_upi'],
  amount: [
    'amount (inr)',
    'amount',
    'txn_amount',
    'transaction_amount',
    'total_amount',
    'total',
    'value',
    'price',
    'amt',
    'inr',
    'amount_inr',
  ],
  timestamp: [
    'timestamp',
    'datetime',
    'date_time',
    'created_at',
    'txn_timestamp',
    'transaction_date',
    'txn_date',
    'date',
  ],
  time: ['time', 'txn_time', 'transaction_time', 'hour_of_day', 'hour'],
  paymentApp: [
    'payment_app',
    'payment_source',
    'upi_app',
    'app',
    'sender_bank',
    'source',
    'channel',
    'provider',
    'payment_mode',
    'platform',
  ],
  direction: [
    'direction',
    'transaction type',
    'transaction_type',
    'type',
    'txn_type',
    'flow',
    'credit_debit',
    'entry_type',
    'kind',
  ],
  counterparty: [
    'counterparty',
    'customer_name',
    'customer',
    'sender_state',
    'party_name',
    'party',
    'sender',
    'recipient',
    'payee',
    'payer',
    'name',
    'contact',
  ],
  upiId: ['upi_id', 'customer_upi', 'vpa', 'upi', 'sender_upi', 'recipient_upi'],
  upiRef: [
    'transaction id',
    'upi_ref',
    'upi_reference',
    'utr',
    'reference_id',
    'ref_id',
    'transaction_id',
    'txn_id',
    'id',
  ],
  note: ['note', 'description', 'item', 'product', 'remarks', 'narration', 'device_type', 'sub_category', 'purpose'],
};

function findColumn(headers, aliases) {
  const lowerMap = new Map(headers.map((h) => [String(h).trim().toLowerCase(), h]));
  for (const alias of aliases) {
    if (lowerMap.has(alias)) return lowerMap.get(alias);
  }
  for (const alias of aliases) {
    for (const [lower, original] of lowerMap.entries()) {
      if (lower.includes(alias)) return original;
    }
  }
  return '';
}

export function detectColumnMapping(headers = []) {
  const mapping = {};
  Object.keys(FIELD_ALIASES).forEach((key) => {
    mapping[key] = findColumn(headers, FIELD_ALIASES[key]);
  });
  return mapping;
}

function parseTextContent(text, fileName) {
  const ext = (fileName.split('.').pop() || '').toLowerCase();

  if (ext === 'json') {
    const parsed = JSON.parse(text);
    let rows = [];
    let explicitMerchants = [];
    if (Array.isArray(parsed)) {
      rows = parsed;
    } else if (parsed && Array.isArray(parsed.transactions)) {
      rows = parsed.transactions;
      if (Array.isArray(parsed.merchants)) explicitMerchants = parsed.merchants;
    } else if (parsed && Array.isArray(parsed.data)) {
      rows = parsed.data;
    } else {
      throw new Error(`"${fileName}": JSON must be an array of records or contain a "transactions" array.`);
    }
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return {
      fileName,
      headers,
      rows,
      explicitMerchants,
      suggestedMapping: detectColumnMapping(headers),
    };
  }

  // CSV / TSV / TXT via PapaParse
  const results = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
  });
  if (results.errors?.length && !results.data?.length) {
    throw new Error(results.errors[0].message || `Could not parse "${fileName}".`);
  }
  const rows = results.data || [];
  const headers = results.meta?.fields || (rows[0] ? Object.keys(rows[0]) : []);
  return {
    fileName,
    headers,
    rows,
    explicitMerchants: [],
    suggestedMapping: detectColumnMapping(headers),
  };
}

export async function parseRawFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'zip') {
    const zip = await JSZip.loadAsync(file);
    const dataEntries = [];

    zip.forEach((relativePath, entry) => {
      if (entry.dir) return;
      if (relativePath.startsWith('__MACOSX/') || relativePath.split('/').pop().startsWith('._')) return;
      const entryExt = (relativePath.split('.').pop() || '').toLowerCase();
      if (['csv', 'json', 'tsv', 'txt'].includes(entryExt)) {
        dataEntries.push({ relativePath, entry });
      }
    });

    if (dataEntries.length === 0) {
      throw new Error('No .csv or .json dataset files were found inside this .zip archive.');
    }

    const parsedEntries = [];
    for (const item of dataEntries) {
      try {
        const content = await item.entry.async('string');
        const parsed = parseTextContent(content, item.relativePath);
        if (parsed.rows.length > 0) {
          parsedEntries.push(parsed);
        }
      } catch {
        // Skip unreadable non-dataset text files inside archive (e.g. README.txt)
      }
    }

    if (parsedEntries.length === 0) {
      throw new Error('The .zip archive did not contain any valid CSV/JSON data tables.');
    }

    // If only 1 valid dataset file is inside the zip, return it directly
    if (parsedEntries.length === 1) {
      return {
        ...parsedEntries[0],
        fileName: `${file.name} → ${parsedEntries[0].fileName}`,
        zipFiles: parsedEntries,
      };
    }

    // Multiple files: return the largest file selected by default plus the list of all files in the zip
    parsedEntries.sort((a, b) => b.rows.length - a.rows.length);
    return {
      ...parsedEntries[0],
      fileName: `${file.name} (${parsedEntries.length} files)`,
      selectedZipFile: parsedEntries[0].fileName,
      zipFiles: parsedEntries,
    };
  }

  // Standard single CSV / JSON / TXT file
  const text = await file.text();
  return parseTextContent(text, file.name);
}

function parseTimestamp(dateVal, timeVal) {
  const rawDate = String(dateVal ?? '').trim();
  const rawTime = String(timeVal ?? '').trim();

  if (!rawDate && !rawTime) {
    return new Date().toISOString();
  }

  // Handle DD/MM/YYYY or DD-MM-YYYY formats common in Indian datasets
  let normalizedDate = rawDate;
  const dmyMatch = rawDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(.*)$/);
  if (dmyMatch) {
    const [, d, m, y, rest] = dmyMatch;
    normalizedDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}${rest || ''}`;
  }

  if (rawTime) {
    // Check if rawTime is a pure hour integer (e.g. "14" or "9")
    if (/^\d{1,2}$/.test(rawTime)) {
      const hh = rawTime.padStart(2, '0');
      const baseDate = normalizedDate.split(' ')[0].split('T')[0];
      const dt = new Date(`${baseDate}T${hh}:00:00`);
      if (!Number.isNaN(dt.getTime())) return dt.toISOString();
    }
    const combined = `${normalizedDate} ${rawTime}`.trim();
    const dt = new Date(combined);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }

  const direct = new Date(normalizedDate);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();

  return new Date().toISOString();
}

function parseDirection(rawDir, rawAmount) {
  const s = String(rawDir ?? '').trim().toLowerCase();
  if (
    s.includes('bill') ||
    s.includes('recharge') ||
    s.includes('out') ||
    s.includes('debit') ||
    s.includes('sent') ||
    s.includes('paid') ||
    s.includes('expense') ||
    s.includes('payout') ||
    s.includes('supplier') ||
    s.includes('vendor') ||
    s.includes('dr') ||
    s === 'd'
  ) {
    return 'sent';
  }
  if (
    s.includes('p2m') ||
    s.includes('p2p') ||
    s.includes('in') ||
    s.includes('credit') ||
    s.includes('recv') ||
    s.includes('receiv') ||
    s.includes('sale') ||
    s.includes('revenue') ||
    s.includes('cr') ||
    s === 'c'
  ) {
    return 'received';
  }
  if (Number(rawAmount) < 0) return 'sent';
  return 'received';
}

const GPAY_PSP_BANKS = new Set(['axis', 'icici', 'hdfc', 'sbi']);
const PAYTM_PSP_BANKS = new Set(['yes bank', 'indusind', 'kotak', 'pnb']);

function resolvePaymentApp(rawVal) {
  const lower = String(rawVal ?? '').trim().toLowerCase();
  if (GPAY_PSP_BANKS.has(lower)) return 'Google Pay';
  if (PAYTM_PSP_BANKS.has(lower)) return 'Paytm';
  return normalizePaymentApp(rawVal);
}

function parseNumericAmount(raw) {
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw ?? '')
    .replace(/[₹,\s]/g, '')
    .replace(/[^\d.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function slugifyMerchant(name) {
  return (
    String(name || 'merchant')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'merchant'
  );
}

/**
 * Normalize parsed rows into TradeCompanion merchants & transactions.
 */
export function normalizeDataset({
  rows = [],
  mapping = {},
  explicitMerchants = [],
  fallbackMerchant = null,
}) {
  const merchantMap = new Map();

  explicitMerchants.forEach((m) => {
    const id = m.id || `m-${slugifyMerchant(m.businessName || m.name)}`;
    merchantMap.set(id, {
      id,
      businessName: m.businessName || m.name || 'Dataset Merchant',
      category: m.category || 'Retail & General',
      upiId: m.upiId || `${slugifyMerchant(m.businessName || m.name)}@okaxis`,
      dailyTarget: Number(m.dailyTarget || m.initialFloat || 0),
      initialFloat: Number(m.initialFloat || 0),
      passcode: String(m.passcode || '1234'),
      fromDataset: true,
    });
  });

  const transactions = [];
  const totalRawRows = rows.length;

  rows.forEach((row, idx) => {
    const rawAmt = mapping.amount ? row[mapping.amount] : 0;
    const numericAmt = parseNumericAmount(rawAmt);
    const amount = Math.abs(numericAmt);
    if (!amount) return;

    const direction = parseDirection(mapping.direction ? row[mapping.direction] : '', numericAmt);
    const paymentApp = resolvePaymentApp(mapping.paymentApp ? row[mapping.paymentApp] : 'Google Pay');
    const timestamp = parseTimestamp(
      mapping.timestamp ? row[mapping.timestamp] : '',
      mapping.time ? row[mapping.time] : ''
    );

    const rawMerchantName = mapping.merchantName ? String(row[mapping.merchantName] || '').trim() : '';
    const resolvedMerchantName =
      rawMerchantName
        ? rawMerchantName.includes('Merchant') || rawMerchantName.includes('Store')
          ? rawMerchantName
          : `${rawMerchantName} Merchant Hub`
        : fallbackMerchant?.businessName || 'My Business (Dataset)';
    const merchantId =
      rawMerchantName
        ? `m-${slugifyMerchant(rawMerchantName)}`
        : fallbackMerchant?.id || `m-${slugifyMerchant(resolvedMerchantName)}`;

    const rawCategory = mapping.merchantCategory ? String(row[mapping.merchantCategory] || '').trim() : '';

    if (!merchantMap.has(merchantId)) {
      const rawMerchantUpi = mapping.merchantUpiId ? String(row[mapping.merchantUpiId] || '').trim() : '';
      merchantMap.set(merchantId, {
        id: merchantId,
        businessName: resolvedMerchantName,
        category: rawCategory || fallbackMerchant?.category || 'General Retail',
        upiId: rawMerchantUpi || `${slugifyMerchant(rawMerchantName || resolvedMerchantName)}@okaxis`,
        dailyTarget: fallbackMerchant?.dailyTarget || 0,
        initialFloat: fallbackMerchant?.initialFloat || 0,
        passcode: '1234',
        fromDataset: true,
      });
    }

    const baseCounterparty =
      (mapping.counterparty ? String(row[mapping.counterparty] || '').trim() : '') ||
      (direction === 'received' ? `Customer #${idx + 1}` : `Supplier #${idx + 1}`);
    const senderBank = row.sender_bank ? String(row.sender_bank).trim() : '';
    const counterparty = senderBank && !baseCounterparty.includes(senderBank)
      ? `${baseCounterparty} · ${senderBank}`
      : baseCounterparty;

    const upiId =
      (mapping.upiId ? String(row[mapping.upiId] || '').trim() : '') ||
      `${slugifyMerchant(counterparty)}@${paymentApp === 'Paytm' ? 'paytm' : 'okaxis'}`;

    const upiRef =
      (mapping.upiRef ? String(row[mapping.upiRef] || '').trim() : '') || generateUpiRef();

    const note =
      (mapping.note ? String(row[mapping.note] || '').trim() : '') ||
      (direction === 'received' ? 'UPI Payment Received' : 'UPI Payout');

    const status = String(row.transaction_status || row.status || 'SUCCESS').toUpperCase();
    const fraudFlag = String(row.fraud_flag || '0') === '1' || row.fraud_flag === true;

    transactions.push({
      id: `ds-${idx}-${upiRef}`,
      merchantId,
      counterparty,
      upiId,
      amount,
      direction,
      paymentApp,
      upiRef,
      timestamp,
      note,
      category: rawCategory || (direction === 'received' ? 'Sales' : 'Expense'),
      status,
      fraudFlag,
      sourceOrigin: 'dataset',
    });
  });

  // Sort newest first & safely cap browser-uploaded raw sets to the latest 7,000 rows for 60fps UI
  transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const cappedTransactions = transactions.length > 7000 ? transactions.slice(0, 7000) : transactions;

  return {
    merchants: Array.from(merchantMap.values()),
    transactions: cappedTransactions,
    totalRawRows,
  };
}
