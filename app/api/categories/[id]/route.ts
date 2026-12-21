import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { slugify } from '@/lib/format';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(id)) as Record<string, unknown> | undefined;
    if (!existing) return jsonError('Category not found.', 404);
    const body = await request.json();
    const name = body.name !== undefined ? String(body.name).trim() : String(existing.name);
    const icon = body.icon !== undefined ? String(body.icon).trim() : String(existing.icon);
    if (name.length < 2 || name.length > 50) return jsonError('Enter a category name between 2 and 50 characters.');
    const sort = body.sort !== undefined && Number.isFinite(Number(body.sort)) ? Math.round(Number(body.sort)) : Number(existing.sort);
    const active = body.active !== undefined ? (body.active ? 1 : 0) : Number(existing.active);
    let slug = String(existing.slug);
    if (body.slug) {
      slug = slugify(String(body.slug));
      const clash = db.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').get(slug, id);
      if (clash) return jsonError('Another category already uses that link name.', 409);
    }
    db.prepare('UPDATE categories SET name = ?, slug = ?, icon = ?, sort = ?, active = ? WHERE id = ?').run(name, slug, icon, sort, active, Number(id));
    return NextResponse.json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(id)) });
  } catch (error) {
    console.error('category update error', error);
    return jsonError('We could not update the category.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const count = db.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?').get(Number(id)) as { n: number };
    if (count.n > 0) return jsonError(`This category still has ${count.n} product${count.n === 1 ? '' : 's'}. Move or delete them before removing it.`, 409);
    db.prepare('DELETE FROM categories WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('category delete error', error);
    return jsonError('We could not delete the category.', 500);
  }
}
