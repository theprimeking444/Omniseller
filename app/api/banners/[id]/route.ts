import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateBanner } from '@/lib/banners';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM banners WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) return jsonError('Banner not found.', 404);
    const body = await request.json();
    const check = validateBanner(body, existing);
    if (check.error || !check.data) return jsonError(check.error || 'Check the banner details.');
    const d = check.data;
    db.prepare('UPDATE banners SET eyebrow = ?, title = ?, subtitle = ?, cta_label = ?, cta_link = ?, theme = ?, tone = ?, active = ?, sort = ? WHERE id = ?').run(
      d.eyebrow, d.title, d.subtitle, d.cta_label, d.cta_link, d.theme, d.tone, d.active, d.sort, Number(id),
    );
    return NextResponse.json({ banner: db.prepare('SELECT * FROM banners WHERE id = ?').get(Number(id)) });
  } catch (error) {
    console.error('banner update error', error);
    return jsonError('We could not update the banner.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    getDb().prepare('DELETE FROM banners WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('banner delete error', error);
    return jsonError('We could not delete the banner.', 500);
  }
}
