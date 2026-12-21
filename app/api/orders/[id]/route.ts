import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';
import { NEXT_STATUSES, ORDER_STATUSES } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to see this order.', 401);
  const { id } = await ctx.params;
  const order = hydrateOrder(Number(id));
  if (!order) return jsonError('Order not found.', 404);
  if (order.user_id !== user.id && user.role !== 'admin') return jsonError('You cannot view this order.', 403);
  return NextResponse.json({ order });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const next = String(body.status || '');
    const note = String(body.note || '').trim().slice(0, 200);
    if (!ORDER_STATUSES.includes(next as (typeof ORDER_STATUSES)[number])) return jsonError('Choose a valid order status.');

    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!order) return jsonError('Order not found.', 404);
    const current = String(order.status);
    if (next === current) return NextResponse.json({ order: hydrateOrder(Number(id)) });
    if (!NEXT_STATUSES[current]?.includes(next)) return jsonError(`An order that is “${current}” cannot move to “${next}”.`, 409);
    if (['Confirmed', 'Ready for pickup', 'Collected'].includes(next) && order.payment_status === 'pending') {
      return jsonError('Payment has not been confirmed for this order yet.', 409);
    }

    const tx = db.transaction(() => {
      const restoring = next === 'Cancelled' || next === 'Refunded';
      if (restoring && !order.stock_restored) {
        const items = db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(Number(id)) as { product_id: number | null; qty: number }[];
        for (const item of items) {
          if (item.product_id) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.qty, item.product_id);
        }
        if (order.voucher_code) db.prepare('UPDATE vouchers SET used = MAX(0, used - 1) WHERE code = ?').run(order.voucher_code);
      }

      let paymentStatus = String(order.payment_status);
      if (next === 'Refunded') paymentStatus = 'refunded';
      else if (next === 'Cancelled' && ['paid', 'test'].includes(paymentStatus)) paymentStatus = 'refunded';

      db.prepare('UPDATE orders SET status = ?, payment_status = ?, stock_restored = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
        next,
        paymentStatus,
        restoring ? 1 : Number(order.stock_restored),
        Number(id),
      );
      const defaultNotes: Record<string, string> = {
        Confirmed: 'Order confirmed by Omniseller.',
        'Ready for pickup': 'Order is ready for pickup.',
        Collected: 'Order marked as collected.',
        Cancelled: 'Order cancelled. Stock was released.',
        Refunded: 'Order refunded.',
      };
      db.prepare('INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)').run(Number(id), next, note || defaultNotes[next] || '');
    });
    tx();

    return NextResponse.json({ order: hydrateOrder(Number(id)) });
  } catch (error) {
    console.error('order update error', error);
    return jsonError('We could not update the order.', 500);
  }
}
