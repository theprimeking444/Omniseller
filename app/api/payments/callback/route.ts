import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getBaseUrl } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const base = getBaseUrl(request);
  const url = new URL(request.url);
  const reference = url.searchParams.get('reference') || url.searchParams.get('trxref') || '';
  if (!reference) return NextResponse.redirect(`${base}/orders?payment=failed`);
  const secret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!secret) return NextResponse.redirect(`${base}/orders?payment=failed`);

  try {
    const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: 'no-store',
    });
    const data = (await verifyRes.json()) as {
      status?: boolean;
      data?: { status?: string; reference?: string; amount?: number; currency?: string; metadata?: { order_id?: number | string } };
    };
    const tx = data.data;
    const db = getDb();
    const order = db
      .prepare('SELECT * FROM orders WHERE order_ref = ? OR payment_ref = ?')
      .get(reference, reference) as Record<string, unknown> | undefined;

    if (!order) return NextResponse.redirect(`${base}/orders?payment=failed`);
    if (!verifyRes.ok || !data.status || tx?.status !== 'success' || (tx.currency && tx.currency !== 'NGN')) {
      if (order.payment_status === 'pending') {
        db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Placed', 'Payment was not completed.')").run(order.id);
      }
      return NextResponse.redirect(`${base}/order/${order.id}?payment=failed`);
    }

    const paidEnough = Number(tx.amount || 0) >= Number(order.total) * 100;
    if (!paidEnough) {
      console.error('paystack amount mismatch', { order: order.id, expected: Number(order.total) * 100, got: tx.amount });
      return NextResponse.redirect(`${base}/order/${order.id}?payment=failed`);
    }

    const tx2 = db.transaction(() => {
      if (order.payment_status === 'pending') {
        db.prepare("UPDATE orders SET payment_status = 'paid', payment_ref = ?, updated_at = datetime('now') WHERE id = ?").run(tx.reference || reference, order.id);
        db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Placed', 'Payment confirmed by Paystack.')").run(order.id);
      }
    });
    tx2();
    return NextResponse.redirect(`${base}/order/${order.id}?new=1`);
  } catch (error) {
    console.error('paystack callback error', error);
    return NextResponse.redirect(`${base}/orders?payment=failed`);
  }
}
