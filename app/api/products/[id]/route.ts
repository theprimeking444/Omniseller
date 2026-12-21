import { NextResponse } from 'next/server';
import { getDb, hydrateProduct, hydrateReview, PRODUCT_SELECT } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { parseProductInput } from '@/lib/product-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

function findProduct(idOrSlug: string) {
  const db = getDb();
  const row = /^\d+$/.test(idOrSlug)
    ? (db.prepare('SELECT * FROM products WHERE id = ?').get(Number(idOrSlug)) as Record<string, unknown> | undefined)
    : (db.prepare('SELECT * FROM products WHERE slug = ?').get(idOrSlug) as Record<string, unknown> | undefined);
  return row;
}

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const row = findProduct(id);
    if (!row) return jsonError('We could not find this product.', 404);
    const user = await getCurrentUser();
    const allowed = row.status === 'approved' || user?.role === 'admin' || (user?.role === 'vendor' && Number(row.vendor_id) === user.id);
    if (!allowed) return jsonError('We could not find this product.', 404);

    const db = getDb();
    const fullRow = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(Number(row.id)) as Record<string, unknown>;
    const product = hydrateProduct(fullRow);
    const reviews = (
      db
        .prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC, id DESC LIMIT 60')
        .all(product.id) as Record<string, unknown>[]
    ).map(hydrateReview);

    const related = (
      db
        .prepare(
          `${PRODUCT_SELECT} WHERE p.category_id = ? AND p.id != ? AND p.status = 'approved' ORDER BY p.is_top DESC, rating DESC, p.id DESC LIMIT 4`,
        )
        .all(product.category_id, product.id) as Record<string, unknown>[]
    ).map(hydrateProduct);

    return NextResponse.json({ product, reviews, related });
  } catch (error) {
    console.error('product get error', error);
    return jsonError('We could not load this product.', 500);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const { id } = await ctx.params;
    if (user.role === 'vendor' && user.vendor_status !== 'approved') return jsonError('Your vendor account is waiting for admin approval. You can list goods after an admin accepts your application.', 403);
    const existing = findProduct(id);
    if (!existing) return jsonError('We could not find this product.', 404);
    const isAdmin = user.role === 'admin';
    const isOwner = user.role === 'vendor' && Number(existing.vendor_id) === user.id;
    if (!isAdmin && !isOwner) return jsonError('You cannot change this product.', 403);

    const body = (await request.json()) as Record<string, unknown>;
    const ex = hydrateProduct(existing);
    const parsed = parseProductInput(body, { isAdmin, existing: ex });
    if (parsed.error || !parsed.data) return jsonError(parsed.error || 'Check the product details.');
    const data = parsed.data;

    const stock = data.stock;

    let status = String(existing.status);
    let rejectReason = existing.reject_reason ? String(existing.reject_reason) : null;
    if (isAdmin) {
      if (body.status !== undefined) {
        if (!['approved', 'pending', 'rejected'].includes(String(body.status))) return jsonError('Invalid product status.');
        status = String(body.status);
        if (status === 'approved') rejectReason = null;
        if (status === 'rejected') rejectReason = String(body.reject_reason || 'This listing does not meet Omniseller guidelines.').trim();
      }
    } else {
      status = 'pending';
      rejectReason = null;
    }

    const db = getDb();
    db.prepare(
      `UPDATE products SET title = ?, description = ?, category_id = ?, price = ?, compare_at_price = ?, was_price_confirmed = ?, stock = ?,
        sizes = ?, colors = ?, images = ?, status = ?, reject_reason = ?, is_flash = ?, is_top = ?, is_new = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      data.title,
      data.description,
      data.category_id,
      data.price,
      data.compare_at_price,
      data.was_price_confirmed,
      stock,
      JSON.stringify(data.sizes),
      JSON.stringify(data.colors),
      JSON.stringify(data.images),
      status,
      rejectReason,
      data.is_flash,
      data.is_top,
      data.is_new,
      ex.id,
    );

    const row = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(ex.id) as Record<string, unknown>;
    return NextResponse.json({ product: hydrateProduct(row), pending: status === 'pending' });
  } catch (error) {
    console.error('product update error', error);
    return jsonError('We could not update the product.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const { id } = await ctx.params;
    const row = findProduct(id);
    if (!row) return jsonError('We could not find this product.', 404);
    const isAdmin = user.role === 'admin';
    const isOwner = user.role === 'vendor' && Number(row.vendor_id) === user.id;
    if (!isAdmin && !isOwner) return jsonError('You cannot delete this product.', 403);
    getDb().prepare('DELETE FROM products WHERE id = ?').run(row.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('product delete error', error);
    return jsonError('We could not delete the product.', 500);
  }
}
