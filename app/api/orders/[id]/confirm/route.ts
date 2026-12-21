import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';

export const runtime = 'nodejs';

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const code = String(body.code || '').trim();
    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!order) return jsonError('Order not found.', 404);
    if (Number(order.user_id) !== user.id) return jsonError('You cannot confirm this order.', 403);
    if (order.status !== 'Ready for pickup') {
      return jsonError(order.status === 'Collected' ? 'This order is already marked as collected.' : 'This order is not ready for pickup yet.', 409);
    }
    if (!code) return jsonError('Enter the 6-digit order code.');
    if (code !== String(order.order_code)) return jsonError('That order code does not match. Check the code and try again.', 400);

    const tx = db.transaction(() => {
      db.prepare("UPDATE orders SET status = 'Collected', updated_at = datetime('now') WHERE id = ?").run(Number(id));
      db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Collected', 'Customer confirmed collection with the order code.')").run(Number(id));
    });
    tx();
    return NextResponse.json({ order: hydrateOrder(Number(id)) });
  } catch (error) {
    console.error('order confirm error', error);
    return jsonError('We could not confirm collection.', 500);
  }
}
