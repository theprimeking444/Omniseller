import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateDeliveryLocation } from '@/lib/delivery';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM delivery_locations WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) return jsonError('Delivery area not found.', 404);
    const body = await request.json();
    const check = validateDeliveryLocation(body, existing);
    if (check.error || !check.data) return jsonError(check.error || 'Check the delivery details.');
    const d = check.data;
    db.prepare('UPDATE delivery_locations SET zone = ?, name = ?, amount = ?, active = ?, sort = ? WHERE id = ?').run(d.zone, d.name, d.amount, d.active, d.sort, Number(id));
    return NextResponse.json({ location: db.prepare('SELECT * FROM delivery_locations WHERE id = ?').get(Number(id)) });
  } catch (error) {
    console.error('delivery update error', error);
    return jsonError('We could not update the delivery area.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    getDb().prepare('DELETE FROM delivery_locations WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('delivery delete error', error);
    return jsonError('We could not delete the delivery area.', 500);
  }
}
