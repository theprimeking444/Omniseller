// Omniseller keeps 8.5% of every vendor sale. Ads charges are separate.
export const VENDOR_COMMISSION_RATE = 0.085;

export function vendorFee(subtotal: number): number {
  return Math.round(Math.max(0, subtotal) * VENDOR_COMMISSION_RATE);
}

export function vendorPayout(subtotal: number): number {
  return Math.max(0, Math.round(subtotal) - vendorFee(subtotal));
}
