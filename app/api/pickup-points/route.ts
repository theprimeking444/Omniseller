import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validatePickup } from '@/lib/pickup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  const db = getDb();
  if (all) {
    const user = await getCurrentUser();
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
    return NextResponse.json({ points: db.prepare('SELECT * FROM pickup_points ORDER BY sort ASC, id ASC').all() });
  }
  return NextResponse.json({ points: db.prepare('SELECT * FROM pickup_points WHERE active = 1 ORDER BY sort ASC, id ASC').all() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const check = validatePickup(body);
    if (check.error || !check.data) return jsonError(check.error || 'Check the pickup point details.');
    const d = check.data;
    const info = getDb()
      .prepare('INSERT INTO pickup_points (name, address, weekday_label, weekday_open, weekday_close, saturday_label, saturday_open, saturday_close, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(d.name, d.address, d.weekday_label, d.weekday_open, d.weekday_close, d.saturday_label, d.saturday_open, d.saturday_close, d.active, d.sort);
    return NextResponse.json({ point: getDb().prepare('SELECT * FROM pickup_points WHERE id = ?').get(Number(info.lastInsertRowid)) }, { status: 201 });
  } catch (error) {
    console.error('pickup create error', error);
    return jsonError('We could not save the pickup point.', 500);
  }
}
