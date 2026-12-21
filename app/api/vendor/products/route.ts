import { NextResponse } from 'next/server';
import { getDb, hydrateProduct, PRODUCT_SELECT } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.role !== 'vendor') return jsonError('This area is for vendor accounts.', 403);
  if (user.vendor_status !== 'approved') return jsonError('Your vendor application is waiting for admin approval.', 403);
  const db = getDb();
  const rows = db.prepare(`${PRODUCT_SELECT} WHERE p.vendor_id = ? ORDER BY p.id DESC`).all(user.id) as Record<string, unknown>[];
  return NextResponse.json({ products: rows.map(hydrateProduct) });
}
