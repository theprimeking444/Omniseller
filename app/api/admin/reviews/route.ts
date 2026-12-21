import { NextResponse } from 'next/server';
import { getDb, hydrateReview } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  const rows = getDb()
    .prepare(
      `SELECT r.*, p.title AS product_title, p.slug AS product_slug, p.is_sample AS product_sample
       FROM reviews r JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC, r.id DESC LIMIT 400`,
    )
    .all() as Record<string, unknown>[];
  return NextResponse.json({ reviews: rows.map(hydrateReview) });
}
