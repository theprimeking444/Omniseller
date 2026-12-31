import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateDeliveryLocation } from '@/lib/delivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  const db = getDb();
  if (all) {
    const user = await getCurrentUser();
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
    return NextResponse.json({ locations: db.prepare('SELECT * FROM delivery_locations ORDER BY sort ASC, id ASC').all() });
  }
  return NextResponse.json({ locations: db.prepare('SELECT * FROM delivery_locations WHERE active = 1 ORDER BY sort ASC, id ASC').all() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const check = validateDeliveryLocation(body);
    if (check.error || !check.data) return jsonError(check.error || 'Check the delivery details.');
    const d = check.data;
    const info = getDb()
      .prepare('INSERT INTO delivery_locations (zone, name, amount, active, sort) VALUES (?, ?, ?, ?, ?)')
      .run(d.zone, d.name, d.amount, d.active, d.sort);
    return NextResponse.json({ location: getDb().prepare('SELECT * FROM delivery_locations WHERE id = ?').get(Number(info.lastInsertRowid)) }, { status: 201 });
  } catch (error) {
    console.error('delivery create error', error);
    return jsonError('We could not save the delivery area.', 500);
  }
}
