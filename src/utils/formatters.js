// Formatting and deterministic visual helpers (strictly letter-initial avatars, zero profile photos)

const AVATAR_PALETTE = [
  { bg: '#1E8E3E', text: '#FFFFFF' }, // Google Green
  { bg: '#E37400', text: '#FFFFFF' }, // Warm Orange
  { bg: '#1A73E8', text: '#FFFFFF' }, // Primary Blue
  { bg: '#9334E6', text: '#FFFFFF' }, // Vibrant Violet
  { bg: '#00897B', text: '#FFFFFF' }, // Deep Teal
  { bg: '#D93025', text: '#FFFFFF' }, // Coral Red
  { bg: '#F29900', text: '#121212' }, // Amber Gold
  { bg: '#3949AB', text: '#FFFFFF' }, // Indigo
  { bg: '#C2185B', text: '#FFFFFF' }, // Magenta
  { bg: '#0097A7', text: '#FFFFFF' }, // Cyan
];

export function formatINR(amount, { decimals = 0, showSign = false } = {}) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  if (num < 0) return `-₹${formatted}`;
  if (showSign && num > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function getInitials(name = '?') {
  const cleaned = String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

export function getSingleInitial(name = '?') {
  const cleaned = String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '');
  return cleaned ? cleaned.charAt(0).toUpperCase() : '?';
}

export function getAvatarColor(seed = 'A') {
  const str = String(seed || 'A');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function generateUpiRef() {
  const now = Date.now().toString().slice(-6);
  const rand = Math.floor(100000 + Math.random() * 900000).toString();
  return `${now}${rand}`;
}

export function toLocalDateKey(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatShortDate(dateKeyOrIso) {
  if (!dateKeyOrIso) return '—';
  const d =
    typeof dateKeyOrIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrIso)
      ? new Date(`${dateKeyOrIso}T00:00:00`)
      : new Date(dateKeyOrIso);
  if (Number.isNaN(d.getTime())) return String(dateKeyOrIso);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${formatTime(iso)}`;
}

export function normalizePaymentApp(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return 'Google Pay';
  if (val.includes('paytm') || val.includes('ptm')) return 'Paytm';
  if (val.includes('gpay') || val.includes('google') || val.includes('tez') || val.includes('okaxis') || val.includes('okicici') || val.includes('oksbi') || val.includes('okhdfcbank')) {
    return 'Google Pay';
  }
  return raw.trim();
}
