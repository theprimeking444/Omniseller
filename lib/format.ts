export function naira(amount: number | string | null | undefined): string {
  const n = Number(amount || 0);
  return '₦' + Math.round(n).toLocaleString('en-NG');
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Converts "18:00" to "6:00 PM". Passes through text that is already formatted. */
export function formatTime(value: string): string {
  if (!value) return '';
  const m = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!m) return value;
  let h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${min} ${suffix}`;
}

export function pickupHours(p: {
  weekday_label?: string;
  weekday_open?: string;
  weekday_close?: string;
  saturday_label?: string;
  saturday_open?: string;
  saturday_close?: string;
}): string {
  const parts: string[] = [];
  if (p.weekday_open && p.weekday_close) {
    parts.push(`${p.weekday_label || 'Monday to Friday'} ${formatTime(p.weekday_open)} to ${formatTime(p.weekday_close)}`);
  }
  if (p.saturday_open && p.saturday_close) {
    parts.push(`${p.saturday_label || 'Saturday'} ${formatTime(p.saturday_open)} to ${formatTime(p.saturday_close)}`);
  }
  return parts.join(' · ');
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

export function discountPercent(price: number, compareAt: number | null | undefined): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

export const ORDER_STATUSES = ['Placed', 'Confirmed', 'Ready for pickup', 'Collected', 'Cancelled', 'Refunded'] as const;

export const NEXT_STATUSES: Record<string, string[]> = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Ready for pickup', 'Cancelled'],
  'Ready for pickup': ['Collected', 'Cancelled'],
  Collected: ['Refunded'],
  Cancelled: ['Refunded'],
  Refunded: [],
};

export function statusTone(status: string): string {
  switch (status) {
    case 'Placed':
      return 'st-placed';
    case 'Confirmed':
      return 'st-confirmed';
    case 'Ready for pickup':
      return 'st-ready';
    case 'Collected':
      return 'st-collected';
    case 'Cancelled':
      return 'st-cancelled';
    case 'Refunded':
      return 'st-refunded';
    default:
      return 'st-placed';
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function cleanArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map((v) => String(v).trim()).filter(Boolean))).slice(0, 12);
  }
  if (typeof value === 'string') {
    return Array.from(new Set(value.split(/[,\n]/).map((v) => v.trim()).filter(Boolean))).slice(0, 12);
  }
  return [];
}
