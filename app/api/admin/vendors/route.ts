import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  const rows = getDb()
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.active, u.vendor_status, u.created_at,
        (SELECT COUNT(*) FROM products p WHERE p.vendor_id = u.id) AS product_count,
        (SELECT COUNT(*) FROM products p WHERE p.vendor_id = u.id AND p.status = 'pending') AS pending_count,
        (SELECT COUNT(*) FROM products p WHERE p.vendor_id = u.id AND p.status = 'approved') AS live_count,
        (SELECT COUNT(DISTINCT oi.order_id) FROM order_items oi JOIN orders o ON o.id = oi.order_id
          WHERE oi.vendor_id = u.id AND o.payment_status IN ('paid','test') AND o.status NOT IN ('Cancelled','Refunded')) AS order_count,
        (SELECT COALESCE(SUM(oi.qty * oi.price),0) FROM order_items oi JOIN orders o ON o.id = oi.order_id
          WHERE oi.vendor_id = u.id AND o.payment_status IN ('paid','test') AND o.status NOT IN ('Cancelled','Refunded')) AS revenue
       FROM users u WHERE u.role = 'vendor'
       ORDER BY CASE WHEN u.vendor_status = 'pending' THEN 0 ELSE 1 END, u.id DESC`,
    )
    .all();
  return NextResponse.json({ vendors: rows });
}
