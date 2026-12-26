import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public list of stores that have at least one live product, for "Search by store".
// Products added by the admin belong to the Omniseller Official Store.
export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT store_name, COUNT(*) AS product_count
         FROM products p JOIN users u ON u.id = p.vendor_id
         WHERE p.status = 'approved' AND u.store_name IS NOT NULL AND store_name <> ''
         GROUP BY store_name COLLATE NOCASE
         ORDER BY store_name COLLATE NOCASE`,
      )
      .all() as { store_name: string; product_count: number }[];
    const official = db.prepare("SELECT COUNT(*) AS n FROM products WHERE status = 'approved' AND vendor_id IS NULL").get() as { n: number };
    const stores = official.n > 0 ? [{ store_name: 'official', label: 'Omniseller Official Store', product_count: official.n }, ...rows.map((r) => ({ ...r, label: r.store_name }))] : rows.map((r) => ({ ...r, label: r.store_name }));
    return NextResponse.json({ stores });
  } catch (error) {
    console.error('stores error', error);
    return NextResponse.json({ stores: [] });
  }
}
