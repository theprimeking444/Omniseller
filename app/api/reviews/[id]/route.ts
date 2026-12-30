import { NextResponse } from 'next/server';
import { getDb, hydrateReview } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

// A customer can edit their own review only within 5 minutes of posting it.
export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to edit your review.', 401);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const row = db
      .prepare("SELECT id, user_id, (julianday('now') - julianday(created_at)) * 1440 AS minutes FROM reviews WHERE id = ?")
      .get(Number(id)) as { id: number; user_id: number | null; minutes: number } | undefined;
    if (!row) return jsonError('Review not found.', 404);
    if (row.user_id !== user.id) return jsonError('You can only edit your own review.', 403);
    if (Number(row.minutes) > 5) return jsonError('You can only edit a review within 5 minutes of posting it.', 403);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rating = Number(body.rating);
    const text = String(body.body || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return jsonError('Choose a rating from 1 to 5.');
    if (text.length < 10) return jsonError('Write at least 10 characters so your review is useful.');
    if (text.length > 1500) return jsonError('Keep your review under 1,500 characters.');

    db.prepare("UPDATE reviews SET rating = ?, body = ?, updated_at = datetime('now') WHERE id = ?").run(rating, text, row.id);
    const updated = db.prepare('SELECT * FROM reviews WHERE id = ?').get(row.id) as Record<string, unknown>;
    return NextResponse.json({ review: hydrateReview(updated) });
  } catch (error) {
    console.error('review update error', error);
    return jsonError('We could not update your review. Please try again.', 500);
  }
}
