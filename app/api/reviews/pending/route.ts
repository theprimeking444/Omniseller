import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to see items waiting for a review.', 401);
  const rows = getDb()
    .prepare(
      `SELECT oi.id, oi.order_id, oi.product_id, oi.title, oi.price, oi.qty, oi.size, oi.color, oi.image,
              o.order_ref, o.updated_at AS collected_at,
              p.slug AS product_slug, p.title AS product_title, p.images AS product_images
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.user_id = ? AND o.status = 'Collected' AND oi.reviewed = 0 AND p.is_sample = 0
       ORDER BY o.updated_at DESC, oi.id DESC`,
    )
    .all(user.id) as Record<string, unknown>[];
  const items = rows.map((r) => ({
    ...r,
    product_images: JSON.parse(String(r.product_images || '[]')),
  }));
  return NextResponse.json({ items });
}
