import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  const db = getDb();
  const valid = "o.payment_status IN ('paid','test') AND o.status NOT IN ('Cancelled','Refunded')";

  const gross = db.prepare(`SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN payment_status = 'test' THEN total ELSE 0 END),0) AS test_sales FROM orders WHERE ${valid.replace(/o\./g, '')}`).get() as { sales: number; orders: number; test_sales: number };
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;

  const last7: { date: string; label: string; sales: number; orders: number }[] = [];
  const dayRows = db
    .prepare(`SELECT date(o.created_at) AS d, SUM(o.total) AS sales, COUNT(*) AS n FROM orders o WHERE ${valid} AND o.created_at >= datetime('now','-6 days') GROUP BY date(o.created_at)`)
    .all() as { d: string; sales: number; n: number }[];
  const dayMap = new Map(dayRows.map((r) => [r.d, r]));
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const hit = dayMap.get(key);
    last7.push({
      date: key,
      label: d.toLocaleDateString('en-NG', { weekday: 'short' }),
      sales: Number(hit?.sales || 0),
      orders: Number(hit?.n || 0),
    });
  }

  const statusRows = db.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all() as { status: string; n: number }[];
  const recentIds = db.prepare('SELECT id FROM orders ORDER BY id DESC LIMIT 6').all() as { id: number }[];
  const top = db
    .prepare(
      `SELECT oi.title, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE ${valid} GROUP BY oi.title ORDER BY revenue DESC LIMIT 5`,
    )
    .all();

  return NextResponse.json({
    sales: Number(gross.sales),
    testSales: Number(gross.test_sales),
    paidOrders: Number(gross.orders),
    totalOrders: count('SELECT COUNT(*) AS n FROM orders'),
    pendingOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Placed'"),
    readyOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Ready for pickup'"),
    customers: count("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
    vendors: count("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor'"),
    liveProducts: count("SELECT COUNT(*) AS n FROM products WHERE status = 'approved' AND is_sample = 0"),
    sampleProducts: count("SELECT COUNT(*) AS n FROM products WHERE is_sample = 1"),
    pendingProducts: count("SELECT COUNT(*) AS n FROM products WHERE status = 'pending'"),
    lowStock: count("SELECT COUNT(*) AS n FROM products WHERE status = 'approved' AND is_sample = 0 AND stock <= 3"),
    demoReviews: count('SELECT COUNT(*) AS n FROM reviews WHERE is_demo = 1'),
    realReviews: count('SELECT COUNT(*) AS n FROM reviews WHERE is_demo = 0'),
    salesByDay: last7,
    ordersByStatus: statusRows,
    topProducts: top,
    recentOrders: recentIds.map((r) => hydrateOrder(r.id)).filter(Boolean),
  });
}
