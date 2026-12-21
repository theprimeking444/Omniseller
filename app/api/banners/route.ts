import { NextResponse } from 'next/server';
import { getDb, getSetting } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { validateBanner } from '@/lib/banners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  const db = getDb();
  if (all) {
    const user = await getCurrentUser();
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
    return NextResponse.json({ banners: db.prepare('SELECT * FROM banners ORDER BY theme ASC, sort ASC, id ASC').all() });
  }
  const theme = url.searchParams.get('theme') || getSetting('theme', 'christmas');
  const banners = db.prepare('SELECT * FROM banners WHERE theme = ? AND active = 1 ORDER BY sort ASC, id ASC').all(theme);
  return NextResponse.json({ banners });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const check = validateBanner(body);
    if (check.error || !check.data) return jsonError(check.error || 'Check the banner details.');
    const d = check.data;
    const info = getDb()
      .prepare('INSERT INTO banners (eyebrow, title, subtitle, cta_label, cta_link, theme, tone, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(d.eyebrow, d.title, d.subtitle, d.cta_label, d.cta_link, d.theme, d.tone, d.active, d.sort);
    return NextResponse.json({ banner: getDb().prepare('SELECT * FROM banners WHERE id = ?').get(Number(info.lastInsertRowid)) }, { status: 201 });
  } catch (error) {
    console.error('banner create error', error);
    return jsonError('We could not save the banner.', 500);
  }
}
