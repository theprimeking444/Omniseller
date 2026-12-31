import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError, safeUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!target) return jsonError('Account not found.', 404);
    if (target.role === 'admin') return jsonError('Admin accounts cannot be changed here.', 403);
    if (target.role !== 'vendor') return jsonError('Only vendor accounts can be suspended or reactivated.', 403);
    const body = await request.json();
    const active = body.active ? 1 : 0;
    const need = active ? 'REACTIVATE' : 'SUSPEND';
    if (String(body.confirm || '').trim() !== need) return jsonError(`Type ${need} in capital letters to confirm.`, 400);
    db.transaction(() => {
      db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active, Number(id));
      if (!active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(Number(id));
    })();
    return NextResponse.json({ user: safeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id)) as Record<string, unknown>) });
  } catch (error) {
    console.error('admin user update error', error);
    return jsonError('We could not update this account.', 500);
  }
}
