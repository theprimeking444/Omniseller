import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validatePickup } from '@/lib/pickup';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM pickup_points WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) return jsonError('Pickup point not found.', 404);
    const body = await request.json();
    const check = validatePickup(body, existing);
    if (check.error || !check.data) return jsonError(check.error || 'Check the pickup point details.');
    const d = check.data;
    db.prepare(
      'UPDATE pickup_points SET name = ?, address = ?, weekday_label = ?, weekday_open = ?, weekday_close = ?, saturday_label = ?, saturday_open = ?, saturday_close = ?, active = ?, sort = ? WHERE id = ?',
    ).run(d.name, d.address, d.weekday_label, d.weekday_open, d.weekday_close, d.saturday_label, d.saturday_open, d.saturday_close, d.active, d.sort, Number(id));
    return NextResponse.json({ point: db.prepare('SELECT * FROM pickup_points WHERE id = ?').get(Number(id)) });
  } catch (error) {
    console.error('pickup update error', error);
    return jsonError('We could not update the pickup point.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    getDb().prepare('DELETE FROM pickup_points WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('pickup delete error', error);
    return jsonError('We could not delete the pickup point.', 500);
  }
}
