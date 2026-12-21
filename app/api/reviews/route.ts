import { NextResponse } from 'next/server';
import { getDb, hydrateReview } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to write a review.', 401);
  try {
    const body = await request.json();
    const orderItemId = Number(body.order_item_id);
    const rating = Number(body.rating);
    const text = String(body.body || '').trim();
    const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
    const photos = rawPhotos
      .map((p: unknown) => String(p))
      .filter((p: string) => p.startsWith('/api/uploads/'))
      .slice(0, 3);
    if (!Number.isFinite(orderItemId)) return jsonError('Choose an item to review.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return jsonError('Choose a star rating from 1 to 5.');
    if (text.length < 10) return jsonError('Write at least 10 characters so your review is useful.');
    if (text.length > 1500) return jsonError('Keep your review under 1,500 characters.');

    const db = getDb();
    const item = db
      .prepare(
        `SELECT oi.*, o.user_id AS order_user_id, o.status AS order_status, p.is_sample AS product_sample, p.title AS product_title
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN products p ON p.id = oi.product_id
         WHERE oi.id = ?`,
      )
      .get(orderItemId) as Record<string, unknown> | undefined;
    if (!item) return jsonError('We could not find that order item.', 404);
    if (Number(item.order_user_id) !== user.id) return jsonError('You can only review items from your own orders.', 403);
    if (item.order_status !== 'Collected') return jsonError('You can review this item after you confirm that you collected it.', 409);
    if (!item.product_id) return jsonError('This product is no longer in the catalogue, so it cannot be reviewed.', 409);
    if (Number(item.product_sample) === 1) return jsonError('Sample listings cannot receive customer reviews.', 409);
    if (Number(item.reviewed) === 1) return jsonError('You have already reviewed this item.', 409);
    if (db.prepare('SELECT 1 FROM reviews WHERE order_item_id = ?').get(orderItemId)) return jsonError('You have already reviewed this item.', 409);

    const reviewId = db.transaction(() => {
      const info = db
        .prepare('INSERT INTO reviews (product_id, user_id, order_item_id, author_name, rating, body, photos, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 0)')
        .run(Number(item.product_id), user.id, orderItemId, user.name, rating, text, JSON.stringify(photos));
      db.prepare('UPDATE order_items SET reviewed = 1 WHERE id = ?').run(orderItemId);
      return Number(info.lastInsertRowid);
    })();

    const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId) as Record<string, unknown>;
    return NextResponse.json({ review: hydrateReview(row) }, { status: 201 });
  } catch (error) {
    console.error('review create error', error);
    return jsonError('We could not save your review. Please try again.', 500);
  }
}
