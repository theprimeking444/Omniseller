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
      `SELECT u.id, u.name, u.email, u.phone, u.picture, u.active, u.created_at,
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
        (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.user_id = u.id AND o.payment_status IN ('paid','test') AND o.status NOT IN ('Cancelled','Refunded')) AS spend,
        (SELECT MAX(o.created_at) FROM orders o WHERE o.user_id = u.id) AS last_order
       FROM users u WHERE u.role = 'customer' ORDER BY u.id DESC`,
    )
    .all();
  return NextResponse.json({ customers: rows });
}
