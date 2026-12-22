import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Public list of stores that have at least one live product, for "Search by store".
export async function GET() {
  try {
    const rows = getDb()
      .prepare(
        `SELECT store_name, COUNT(*) AS product_count
         FROM products p JOIN users u ON u.id = p.vendor_id
         WHERE p.status = 'approved' AND u.store_name IS NOT NULL AND store_name <> ''
         GROUP BY store_name COLLATE NOCASE
         ORDER BY store_name COLLATE NOCASE`,
      )
      .all() as { store_name: string; product_count: number }[];
    return NextResponse.json({ stores: rows });
  } catch (error) {
    console.error('stores error', error);
    return NextResponse.json({ stores: [] });
  }
}
