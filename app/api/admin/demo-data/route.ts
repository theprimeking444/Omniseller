import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';

export async function DELETE() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const db = getDb();
    const result = db.transaction(() => {
      const sampleIds = (db.prepare('SELECT id FROM products WHERE is_sample = 1').all() as { id: number }[]).map((r) => r.id);
      const reviews = db.prepare('DELETE FROM reviews WHERE is_demo = 1 OR product_id IN (SELECT id FROM products WHERE is_sample = 1)').run();
      const products = db.prepare('DELETE FROM products WHERE is_sample = 1').run();
      return { removedProducts: products.changes, removedReviews: reviews.changes, sampleIds };
    })();
    return NextResponse.json({ ok: true, removedProducts: result.removedProducts, removedReviews: result.removedReviews });
  } catch (error) {
    console.error('demo delete error', error);
    return jsonError('We could not delete the sample data.', 500);
  }
}
