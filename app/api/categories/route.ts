import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { slugify } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  if (all) {
    const user = await getCurrentUser();
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  }
  const db = getDb();
  const rows = all
    ? db.prepare('SELECT * FROM categories ORDER BY sort ASC, id ASC').all()
    : db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort ASC, id ASC').all();
  return NextResponse.json({ categories: rows });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const icon = String(body.icon || 'ShoppingBag').trim();
    if (name.length < 2 || name.length > 50) return jsonError('Enter a category name between 2 and 50 characters.');
    const db = getDb();
    let slug = slugify(name);
    let n = 2;
    while (db.prepare('SELECT 1 FROM categories WHERE slug = ?').get(slug)) slug = `${slugify(name)}-${n++}`;
    const sort = Number.isFinite(Number(body.sort)) ? Math.round(Number(body.sort)) : (db.prepare('SELECT COALESCE(MAX(sort),0) AS m FROM categories').get() as { m: number }).m + 1;
    const info = db.prepare('INSERT INTO categories (name, slug, icon, sort, active) VALUES (?, ?, ?, ?, ?)').run(name, slug, icon, sort, body.active === false ? 0 : 1);
    return NextResponse.json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(info.lastInsertRowid)) }, { status: 201 });
  } catch (error) {
    console.error('category create error', error);
    return jsonError('We could not add the category.', 500);
  }
}
