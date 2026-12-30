import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!row) return jsonError('Review not found.', 404);
    db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('review delete error', error);
    return jsonError('We could not delete the review.', 500);
  }
}
