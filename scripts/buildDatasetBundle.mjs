import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const ZIP_SOURCE =
  'C:/Users/Babitha M/.gemini/antigravity/brain/a9c25123-5d27-460a-8a2a-7563b40366a6/.user_uploaded/media_1795452570045_3f8ec801.zip';
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const CSV_DEST = path.join(DATA_DIR, 'upi_transactions_2024.csv');
const PUBLIC_DATA_DIR = path.join(PROJECT_ROOT, 'public', 'data');
const BUNDLE_DEST = path.join(PUBLIC_DATA_DIR, 'upi_2024_bundle.json');

// Real Indian UPI PSP bank routing (deterministic mapping from sender_bank)
const GPAY_PSP_BANKS = new Set(['Axis', 'ICICI', 'HDFC', 'SBI']);

function mapBankToPaymentApp(senderBank) {
  return GPAY_PSP_BANKS.has(senderBank) ? 'Google Pay' : 'Paytm';
}

function bankToHandle(bank, paymentApp) {
  const b = String(bank || 'upi').toLowerCase().replace(/\s+/g, '');
  if (paymentApp === 'Paytm') return 'paytm';
  if (b === 'axis') return 'okaxis';
  if (b === 'icici') return 'okicici';
  if (b === 'hdfc') return 'okhdfcbank';
  if (b === 'sbi') return 'oksbi';
  return `ok${b}`;
}

function slugify(str) {
  return String(str || 'merchant')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });

  // Extract CSV from user's uploaded zip if not already extracted
  if (!fs.existsSync(CSV_DEST)) {
    const zipBytes = fs.readFileSync(ZIP_SOURCE);
    const zip = await JSZip.loadAsync(zipBytes);
    const csvText = await zip.file('upi_transactions_2024.csv').async('string');
    fs.writeFileSync(CSV_DEST, csvText, 'utf8');
    console.log('Extracted user dataset to:', CSV_DEST);
  }

  const raw = fs.readFileSync(CSV_DEST, 'utf8');
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const totalRows = lines.length - 1;

  // Compute full-dataset (all 250,000 rows) stats per merchant_category
  // AND collect exact row-level transactions for the most recent 10 days (2024-12-21..2024-12-30)
  const WINDOW_START = '2024-12-21';

  const merchantStats = new Map();
  const windowTransactions = [];
  let minDate = '9999-99-99';
  let maxDate = '0000-00-00';
  let totalSuccess = 0;
  let totalFailed = 0;
  let totalFraud = 0;
  let totalGpayRows = 0;
  let totalPaytmRows = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const c = lines[i].split(',');
    if (c.length < 17) continue;

    const txnId = c[0];
    const tsRaw = c[1]; // YYYY-MM-DD HH:MM:SS
    const dateKey = tsRaw.slice(0, 10);
    const txnType = c[2]; // P2P | P2M | Bill Payment | Recharge
    const category = c[3]; // Grocery | Food | Shopping | ...
    const amount = Number(c[4]) || 0;
    const status = c[5]; // SUCCESS | FAILED
    const senderAge = c[6];
    const senderState = c[8];
    const senderBank = c[9];
    const receiverBank = c[10];
    const deviceType = c[11];
    const networkType = c[12];
    const fraudFlag = c[13] === '1';

    if (dateKey < minDate) minDate = dateKey;
    if (dateKey > maxDate) maxDate = dateKey;
    if (status === 'SUCCESS') totalSuccess += 1;
    else totalFailed += 1;
    if (fraudFlag) totalFraud += 1;

    const paymentApp = mapBankToPaymentApp(senderBank);
    if (paymentApp === 'Google Pay') totalGpayRows += 1;
    else totalPaytmRows += 1;

    const direction = txnType === 'Bill Payment' || txnType === 'Recharge' ? 'sent' : 'received';

    if (!merchantStats.has(category)) {
      merchantStats.set(category, {
        category,
        totalRows: 0,
        successRows: 0,
        failedRows: 0,
        fraudRows: 0,
        inflowTotal: 0,
        outflowTotal: 0,
        gpayTotal: 0,
        paytmTotal: 0,
        daysSet: new Set(),
      });
    }
    const st = merchantStats.get(category);
    st.totalRows += 1;
    st.daysSet.add(dateKey);
    if (status === 'SUCCESS') st.successRows += 1;
    else st.failedRows += 1;
    if (fraudFlag) st.fraudRows += 1;

    if (status === 'SUCCESS') {
      if (direction === 'received') {
        st.inflowTotal += amount;
        if (paymentApp === 'Google Pay') st.gpayTotal += amount;
        else st.paytmTotal += amount;
      } else {
        st.outflowTotal += amount;
      }
    }

    if (dateKey >= WINDOW_START) {
      const merchantId = `m-${slugify(category)}`;
      const counterparty =
        direction === 'received'
          ? `${senderState} · ${senderBank} (${senderAge})`
          : `${txnType} · ${receiverBank} (${senderState})`;
      const upiId = `${slugify(senderState)}.${slugify(senderBank)}@${bankToHandle(senderBank, paymentApp)}`;

      windowTransactions.push({
        id: txnId,
        merchantId,
        counterparty,
        upiId,
        amount,
        direction,
        paymentApp,
        upiRef: txnId,
        timestamp: tsRaw.replace(' ', 'T'),
        note: `${txnType} · ${category} · ${deviceType}/${networkType}`,
        category,
        txnType,
        status,
        fraudFlag,
        senderState,
        senderBank,
        receiverBank,
        deviceType,
        networkType,
        sourceOrigin: 'dataset',
      });
    }
  }

  // Sort merchants by volume (Grocery & Food top the list!)
  const merchants = Array.from(merchantStats.values())
    .sort((a, b) => b.totalRows - a.totalRows)
    .map((st) => {
      const days = Math.max(1, st.daysSet.size);
      const avgDailyInflow = Math.round(st.inflowTotal / days);
      const slug = slugify(st.category);
      return {
        id: `m-${slug}`,
        businessName: `${st.category} Merchant Hub`,
        category: st.category,
        upiId: `${slug}.hub@okaxis`,
        dailyTarget: Math.round((avgDailyInflow * 1.1) / 500) * 500,
        initialFloat: Math.round(avgDailyInflow * 1.5),
        passcode: '1234',
        fromDataset: true,
        fullYearStats: {
          totalRows: st.totalRows,
          successRows: st.successRows,
          failedRows: st.failedRows,
          fraudRows: st.fraudRows,
          inflowTotal: st.inflowTotal,
          outflowTotal: st.outflowTotal,
          gpayTotal: st.gpayTotal,
          paytmTotal: st.paytmTotal,
          avgDailyInflow,
          daysCovered: days,
        },
      };
    });

  // Sort newest first
  windowTransactions.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const groceryWindowNet = windowTransactions
    .filter((t) => t.merchantId === merchants[0].id && t.status === 'SUCCESS')
    .reduce((s, t) => s + (t.direction === 'received' ? t.amount : -t.amount), 0);

  const bundle = {
    meta: {
      fileName: 'upi_transactions_2024.csv (archive_(1).zip)',
      loadedAt: new Date().toISOString(),
      totalRowsInCsv: totalRows,
      rowCount: windowTransactions.length,
      windowStart: WINDOW_START,
      windowEnd: maxDate,
      fullDateRange: `${minDate} to ${maxDate}`,
      merchantCount: merchants.length,
      totalSuccess,
      totalFailed,
      totalFraud,
      totalGpayRows,
      totalPaytmRows,
      isSample: false,
      isUserDataset: true,
    },
    initialBalance: Math.max(0, Math.round(groceryWindowNet / 10)),
    merchants,
    transactions: windowTransactions,
  };

  fs.writeFileSync(BUNDLE_DEST, JSON.stringify(bundle));
  const sizeKB = Math.round(fs.statSync(BUNDLE_DEST).size / 1024);
  console.log(
    `Built user dataset bundle: ${totalRows} total CSV rows -> ${windowTransactions.length} detailed recent rows (${WINDOW_START}..${maxDate}), ${merchants.length} merchants, ${sizeKB} KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
