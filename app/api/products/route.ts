import { NextResponse } from 'next/server';
import { getDb, hydrateProduct, PRODUCT_SELECT } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { slugify } from '@/lib/format';
import { parseProductInput } from '@/lib/product-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const p = url.searchParams;
    const db = getDb();
    const all = p.get('all') === '1';
    const user = all ? await getCurrentUser() : null;
    if (all && user?.role !== 'admin') return jsonError('Admin access is required.', 403);

    const where: string[] = [];
    const params: unknown[] = [];

    if (all) {
      const status = p.get('status');
      if (status && status !== 'all') {
        where.push('p.status = ?');
        params.push(status);
      }
    } else {
      where.push("p.status = 'approved'");
    }

    const ids = (p.get('ids') || '')
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((v) => Number.isFinite(v) && v > 0);
    if (ids.length) {
      where.push(`p.id IN (${ids.map(() => '?').join(',')})`);
      params.push(...ids);
    }

    const q = (p.get('q') || '').trim();
    if (q) {
      where.push('(p.title LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const category = (p.get('category') || '').trim();
    if (category) {
      where.push('c.slug = ?');
      params.push(category);
    }

    const store = (p.get('store') || '').trim();
    if (store) {
      if (store.toLowerCase() === 'official' || store.toLowerCase() === 'official store' || store.toLowerCase() === 'omniseller official store') {
        where.push('p.vendor_id IS NULL');
      } else {
        where.push('u.store_name = ? COLLATE NOCASE');
        params.push(store);
      }
    }
    if (p.get('official') === '1') where.push('p.vendor_id IS NULL');

    const min = Number(p.get('min'));
    if (Number.isFinite(min) && p.get('min')) {
      where.push('p.price >= ?');
      params.push(min);
    }
    const max = Number(p.get('max'));
    if (Number.isFinite(max) && p.get('max')) {
      where.push('p.price <= ?');
      params.push(max);
    }

    if (p.get('flash') === '1') where.push('p.is_flash = 1');
    if (p.get('top') === '1') where.push('p.is_top = 1');
    if (p.get('new') === '1') where.push('p.is_new = 1');
    if (p.get('in_stock') === '1') where.push('p.stock > 0');

    const minRating = Number(p.get('rating'));
    if (Number.isFinite(minRating) && minRating > 0) {
      where.push('COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) >= ?');
      params.push(minRating);
    }

    const sort = p.get('sort') || 'popular';
    const orderBy =
      sort === 'newest'
        ? 'p.is_new DESC, p.created_at DESC, p.id DESC'
        : sort === 'price_asc'
          ? 'p.price ASC, p.id DESC'
          : sort === 'price_desc'
            ? 'p.price DESC, p.id DESC'
            : sort === 'rating'
              ? 'rating DESC, review_count DESC, p.id DESC'
              : sort === 'discount'
                ? 'CASE WHEN p.compare_at_price IS NOT NULL AND p.compare_at_price > p.price THEN (p.compare_at_price - p.price) * 1.0 / p.compare_at_price ELSE 0 END DESC, p.id DESC'
                : 'p.is_top DESC, rating DESC, review_count DESC, p.id DESC';

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const limit = Math.min(Math.max(Number(p.get('limit')) || 48, 1), 200);
    const page = Math.max(Number(p.get('page')) || 1, 1);
    const offset = (page - 1) * limit;

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS n FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN users u ON u.id = p.vendor_id ${whereSql}`)
      .get(...params) as { n: number };
    const rows = db
      .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Record<string, unknown>[];

    return NextResponse.json({
      products: rows.map(hydrateProduct),
      total: totalRow.n,
      page,
      pages: Math.max(1, Math.ceil(totalRow.n / limit)),
    });
  } catch (error) {
    console.error('products list error', error);
    return jsonError('We could not load products.', 500);
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.role !== 'admin' && user.vendor_status !== 'approved') return jsonError('Only approved seller accounts can add products.', 403);

  try {
    const body = await request.json();
    const isAdmin = user.role === 'admin';
    const parsed = parseProductInput(body, { isAdmin });
    if (parsed.error || !parsed.data) return jsonError(parsed.error || 'Check the product details.');
    const data = parsed.data;
    const db = getDb();

    let slug = slugify(data.title);
    let n = 2;
    while (db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) slug = `${slugify(data.title)}-${n++}`;

    const status = isAdmin ? 'approved' : 'pending';
    const info = db
      .prepare(
        `INSERT INTO products (title, slug, description, category_id, price, compare_at_price, was_price_confirmed, stock, sizes, colors, images, vendor_id, is_sample, status, is_flash, is_top, is_new)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.title,
        slug,
        data.description,
        data.category_id,
        data.price,
        data.compare_at_price,
        data.was_price_confirmed,
        data.stock,
        JSON.stringify(data.sizes),
        JSON.stringify(data.colors),
        JSON.stringify(data.images),
        isAdmin ? null : user.id,
        0,
        status,
        data.is_flash,
        data.is_top,
        data.is_new,
      );
    const row = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    return NextResponse.json({ product: hydrateProduct(row), pending: status === 'pending' }, { status: 201 });
  } catch (error) {
    console.error('product create error', error);
    return jsonError('We could not save the product.', 500);
  }
}
