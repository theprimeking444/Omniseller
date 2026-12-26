import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';
import { vendorFee, vendorPayout } from '@/lib/fees';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.vendor_status !== 'approved') return jsonError('Your vendor application is waiting for admin approval.', 403);
  const db = getDb();
  const rows = db
    .prepare('SELECT DISTINCT o.id FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE oi.vendor_id = ? ORDER BY o.id DESC LIMIT 200')
    .all(user.id) as { id: number }[];
  const orders = rows
    .map((r) => hydrateOrder(r.id))
    .filter(Boolean)
    .map((order) => {
      const items = (order!.items || []).filter((i) => i.vendor_id === user.id);
      const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
      return {
        ...order!,
        items,
        vendor_subtotal: subtotal,
        vendor_fee: vendorFee(subtotal),
        vendor_payout: vendorPayout(subtotal),
      };
    });
  return NextResponse.json({ orders });
}
