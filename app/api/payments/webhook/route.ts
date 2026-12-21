import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const secret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!secret) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const raw = await request.text();
    const signature = request.headers.get('x-paystack-signature') || '';
    const expected = crypto.createHmac('sha512', secret).update(raw).digest('hex');
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
    const event = JSON.parse(raw) as { event?: string; data?: { status?: string; reference?: string; amount?: number; currency?: string; metadata?: { order_id?: number | string } } };
    if (event.event === 'charge.success' && event.data?.status === 'success') {
      const db = getDb();
      const reference = event.data.reference || '';
      const order = db
        .prepare('SELECT * FROM orders WHERE order_ref = ? OR payment_ref = ?')
        .get(reference, reference) as Record<string, unknown> | undefined;
      if (order && order.payment_status === 'pending' && Number(event.data.amount || 0) >= Number(order.total) * 100 && (!event.data.currency || event.data.currency === 'NGN')) {
        const tx = db.transaction(() => {
          db.prepare("UPDATE orders SET payment_status = 'paid', payment_ref = ?, updated_at = datetime('now') WHERE id = ?").run(reference, order.id);
          db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Placed', 'Payment confirmed by Paystack.')").run(order.id);
        });
        tx();
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('paystack webhook error', error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
