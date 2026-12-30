import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, isEmail, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET: an admin can list every item request; a signed-in customer sees their own.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const all = url.searchParams.get('all') === '1';
  const user = await getCurrentUser();
  const db = getDb();
  if (all) {
    if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
    const requests = db.prepare('SELECT * FROM item_requests ORDER BY id DESC LIMIT 300').all();
    return NextResponse.json({ requests });
  }
  if (!user) return NextResponse.json({ requests: [] });
  const requests = db
    .prepare("SELECT * FROM item_requests WHERE user_id = ? OR lower(email) = lower(?) ORDER BY id DESC LIMIT 50")
    .all(user.id, user.email);
  return NextResponse.json({ requests });
}

// POST: a customer asks for an item that is not in the store yet.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const user = await getCurrentUser();
    const title = String(body.title || '').trim();
    const details = String(body.details || '').trim().slice(0, 1000);
    const name = String(body.name || user?.name || '').trim();
    const email = String(body.email || user?.email || '').trim().toLowerCase();
    const phone = String(body.phone || user?.phone || '').trim();
    const budget = body.budget === '' || body.budget == null ? null : Math.round(Number(body.budget));
    const notify = body.notify === false || body.notify === 0 ? 0 : 1;

    if (title.length < 3 || title.length > 120) return jsonError('Tell us the item you want (3 to 120 characters).');
    if (details.length < 3) return jsonError('Add details: size, colour, brand, or where you saw it.');
    if (name.length < 2) return jsonError('Enter your name.');
    if (!isEmail(email)) return jsonError('Enter a valid email address so we can reach you.');
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) return jsonError('Enter a valid phone number.');
    if (budget !== null && (!Number.isFinite(budget) || budget < 0)) return jsonError('Enter a valid budget in naira, or leave it empty.');

    const db = getDb();
    const recent = db
      .prepare("SELECT COUNT(*) AS n FROM item_requests WHERE lower(email) = lower(?) AND created_at > datetime('now', '-1 day')")
      .get(email) as { n: number };
    if (recent.n >= 20) return jsonError('You have sent many requests today. Please try again tomorrow.', 429);

    const info = db
      .prepare('INSERT INTO item_requests (user_id, name, email, phone, title, details, budget, notify_email, notify_browser) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)')
      .run(user?.id ?? null, name, email, phone || null, title, details, budget, notify);
    const row = db.prepare('SELECT * FROM item_requests WHERE id = ?').get(Number(info.lastInsertRowid));
    return NextResponse.json({ request: row }, { status: 201 });
  } catch (error) {
    console.error('item request error', error);
    return jsonError('We could not send your request. Please try again.', 500);
  }
}
