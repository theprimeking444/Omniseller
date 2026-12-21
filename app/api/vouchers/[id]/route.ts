import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateVoucher } from '@/lib/voucher-api';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) return jsonError('Voucher not found.', 404);
    const body = await request.json();
    const check = validateVoucher(body, existing);
    if (check.error || !check.data) return jsonError(check.error || 'Check the voucher details.');
    const d = check.data;
    const clash = db.prepare('SELECT id FROM vouchers WHERE code = ? AND id != ?').get(d.code, Number(id));
    if (clash) return jsonError('Another voucher already uses that code.', 409);
    db.prepare('UPDATE vouchers SET code = ?, description = ?, type = ?, value = ?, min_spend = ?, max_discount = ?, active = ?, expires_at = ?, usage_limit = ? WHERE id = ?').run(
      d.code, d.description, d.type, d.value, d.min_spend, d.max_discount, d.active, d.expires_at, d.usage_limit, Number(id),
    );
    return NextResponse.json({ voucher: db.prepare('SELECT * FROM vouchers WHERE id = ?').get(Number(id)) });
  } catch (error) {
    console.error('voucher update error', error);
    return jsonError('We could not update the voucher.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    getDb().prepare('DELETE FROM vouchers WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('voucher delete error', error);
    return jsonError('We could not delete the voucher.', 500);
  }
}
