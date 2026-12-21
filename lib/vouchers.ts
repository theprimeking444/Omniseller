import type { Voucher } from './types';

export function voucherProblem(v: Voucher, subtotal: number): string | null {
  if (!v.active) return 'This voucher is not active.';
  if (v.expires_at && v.expires_at < new Date().toISOString().slice(0, 10)) return 'This voucher has expired.';
  if (v.usage_limit !== null && v.usage_limit !== undefined && v.used >= v.usage_limit) return 'This voucher has reached its limit.';
  if (subtotal < v.min_spend) return `This voucher needs a minimum spend of ₦${v.min_spend.toLocaleString('en-NG')}.`;
  return null;
}

export function voucherDiscount(v: Voucher, subtotal: number): number {
  let discount = v.type === 'percent' ? Math.floor((subtotal * v.value) / 100) : v.value;
  if (v.type === 'percent' && v.max_discount !== null && v.max_discount !== undefined) {
    discount = Math.min(discount, v.max_discount);
  }
  return Math.max(0, Math.min(discount, subtotal));
}
