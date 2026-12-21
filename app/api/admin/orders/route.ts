import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  const rows = getDb().prepare('SELECT id FROM orders ORDER BY id DESC LIMIT 300').all() as { id: number }[];
  return NextResponse.json({ orders: rows.map((r) => hydrateOrder(r.id)).filter(Boolean) });
}
