import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateVoucher } from '@/lib/voucher-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  const db = getDb();
  if (all) {
    const user = await getCurrentUser();
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
    return NextResponse.json({ vouchers: db.prepare('SELECT * FROM vouchers ORDER BY id DESC').all() });
  }
  const vouchers = db
    .prepare("SELECT * FROM vouchers WHERE active = 1 AND (expires_at IS NULL OR expires_at >= date('now')) AND (usage_limit IS NULL OR used < usage_limit) ORDER BY id DESC")
    .all();
  return NextResponse.json({ vouchers });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const check = validateVoucher(body);
    if (check.error || !check.data) return jsonError(check.error || 'Check the voucher details.');
    const d = check.data;
    const db = getDb();
    if (db.prepare('SELECT 1 FROM vouchers WHERE code = ?').get(d.code)) return jsonError('A voucher with that code already exists.', 409);
    const info = db
      .prepare('INSERT INTO vouchers (code, description, type, value, min_spend, max_discount, active, expires_at, usage_limit, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)')
      .run(d.code, d.description, d.type, d.value, d.min_spend, d.max_discount, d.active, d.expires_at, d.usage_limit);
    return NextResponse.json({ voucher: db.prepare('SELECT * FROM vouchers WHERE id = ?').get(Number(info.lastInsertRowid)) }, { status: 201 });
  } catch (error) {
    console.error('voucher create error', error);
    return jsonError('We could not save the voucher.', 500);
  }
}
