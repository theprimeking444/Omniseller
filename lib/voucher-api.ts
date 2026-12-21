export type VoucherInput = {
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  min_spend: number;
  max_discount: number | null;
  active: number;
  expires_at: string | null;
  usage_limit: number | null;
};

export function validateVoucher(body: Record<string, unknown>, existing?: Record<string, unknown>) {
  const pick = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : existing ? existing[key] : fallback);
  const code = String(pick('code', '')).trim().toUpperCase();
  const description = String(pick('description', '')).trim();
  const type = String(pick('type', 'percent'));
  const value = Math.round(Number(pick('value', NaN)));
  const min_spend = Math.round(Number(pick('min_spend', 0))) || 0;
  const rawMax = pick('max_discount', null);
  const max_discount = rawMax === null || rawMax === '' || rawMax === undefined ? null : Math.round(Number(rawMax));
  const active = pick('active', 1) ? 1 : 0;
  const rawExpiry = pick('expires_at', null);
  const expires_at = rawExpiry ? String(rawExpiry).slice(0, 10) : null;
  const rawLimit = pick('usage_limit', null);
  const usage_limit = rawLimit === null || rawLimit === '' || rawLimit === undefined ? null : Math.round(Number(rawLimit));

  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return { error: 'Voucher code must be 3 to 24 letters or numbers, with no spaces.' };
  if (description.length > 120) return { error: 'Keep the description under 120 characters.' };
  if (type !== 'percent' && type !== 'fixed') return { error: 'Choose a percentage or fixed amount voucher.' };
  if (!Number.isFinite(value) || value <= 0) return { error: 'Enter a discount value greater than zero.' };
  if (type === 'percent' && value > 90) return { error: 'A percentage voucher cannot be more than 90%.' };
  if (min_spend < 0) return { error: 'Minimum spend cannot be negative.' };
  if (type === 'fixed' && value > 5_000_000) return { error: 'That fixed discount is too large.' };
  if (max_discount !== null && (!Number.isFinite(max_discount) || max_discount <= 0)) return { error: 'Maximum discount must be greater than zero, or left empty.' };
  if (type === 'fixed') return { data: { code, description, type: type as 'fixed', value, min_spend, max_discount: null, active, expires_at, usage_limit } };
  if (expires_at && !/^\d{4}-\d{2}-\d{2}$/.test(expires_at)) return { error: 'Enter the expiry date as YYYY-MM-DD.' };
  if (usage_limit !== null && (!Number.isFinite(usage_limit) || usage_limit < 1)) return { error: 'Usage limit must be at least 1, or left empty.' };
  return { data: { code, description, type: type as 'percent', value, min_spend, max_discount, active, expires_at, usage_limit } };
}
