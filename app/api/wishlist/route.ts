import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function idsFor(userId: number) {
  const rows = getDb()
    .prepare("SELECT w.product_id FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? AND p.status = 'approved' ORDER BY w.created_at DESC")
    .all(userId) as { product_id: number }[];
  return rows.map((r) => r.product_id);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ids: [] });
  return NextResponse.json({ ids: await idsFor(user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Sign in to save items to your wishlist.', 401);
  try {
    const body = await request.json();
    const productId = Number(body.product_id);
    const db = getDb();
    const product = db.prepare("SELECT id FROM products WHERE id = ? AND status = 'approved'").get(productId);
    if (!product) return jsonError('Product not found.', 404);
    db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(user.id, productId);
    return NextResponse.json({ ids: await idsFor(user.id) });
  } catch (error) {
    console.error('wishlist add error', error);
    return jsonError('We could not update your wishlist.', 500);
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Sign in to use your wishlist.', 401);
  try {
    const url = new URL(request.url);
    let productId = Number(url.searchParams.get('productId'));
    if (!productId) {
      const body = await request.json().catch(() => ({}));
      productId = Number(body.product_id);
    }
    if (productId) getDb().prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(user.id, productId);
    return NextResponse.json({ ids: await idsFor(user.id) });
  } catch (error) {
    console.error('wishlist remove error', error);
    return jsonError('We could not update your wishlist.', 500);
  }
}
