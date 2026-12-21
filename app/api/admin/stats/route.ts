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

  const gross = db
    .prepare(
      `SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total ELSE 0 END),0) AS online_sales,
        COALESCE(SUM(CASE WHEN payment_status = 'test' THEN total ELSE 0 END),0) AS test_sales,
        COALESCE(SUM(discount),0) AS discounts,
        COALESCE(SUM(CASE WHEN voucher_code IS NOT NULL AND voucher_code != '' THEN 1 ELSE 0 END),0) AS voucher_orders
       FROM orders WHERE ${valid.replace(/o\./g, '')}`,
    )
    .get() as { sales: number; orders: number; online_sales: number; test_sales: number; discounts: number; voucher_orders: number };
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;

  // Units sold in paid orders, and where those goods are now.
  const units = db
    .prepare(
      `SELECT COALESCE(SUM(oi.qty),0) AS sold,
        COALESCE(SUM(CASE WHEN o.status = 'Collected' THEN oi.qty ELSE 0 END),0) AS collected,
        COALESCE(SUM(CASE WHEN o.status IN ('Placed','Confirmed','Ready for pickup') THEN oi.qty ELSE 0 END),0) AS awaiting
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE oi.order_id IN (SELECT id FROM orders o WHERE ${valid})`,
    )
    .get() as { sold: number; collected: number; awaiting: number };

  // All orders by status, with the number of units in each stage.
  const statusRows = db
    .prepare(
      `SELECT o.status AS status, COUNT(DISTINCT o.id) AS orders, COALESCE(SUM(oi.qty),0) AS units
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.status`,
    )
    .all() as { status: string; orders: number; units: number }[];
  const statusMap = new Map(statusRows.map((r) => [r.status, r]));
  const tracking = ['Placed', 'Confirmed', 'Ready for pickup', 'Collected', 'Cancelled', 'Refunded'].map((status) => ({
    status,
    orders: Number(statusMap.get(status)?.orders || 0),
    units: Number(statusMap.get(status)?.units || 0),
  }));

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

  const recentIds = db.prepare('SELECT id FROM orders ORDER BY id DESC LIMIT 6').all() as { id: number }[];
  const top = db
    .prepare(
      `SELECT oi.title, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE ${valid} GROUP BY oi.title ORDER BY revenue DESC LIMIT 5`,
    )
    .all();

  const paidOrders = Number(gross.orders);
  const sales = Number(gross.sales);

  return NextResponse.json({
    sales,
    onlineSales: Number(gross.online_sales),
    testSales: Number(gross.test_sales),
    paidOrders,
    avgOrderValue: paidOrders ? Math.round(sales / paidOrders) : 0,
    discountsGiven: Number(gross.discounts),
    voucherOrders: Number(gross.voucher_orders),
    totalOrders: count('SELECT COUNT(*) AS n FROM orders'),
    pendingOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Placed'"),
    confirmedOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Confirmed'"),
    readyOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Ready for pickup'"),
    collectedOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Collected'"),
    cancelledOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Cancelled'"),
    refundedOrders: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'Refunded'"),
    unitsSold: Number(units.sold),
    unitsCollected: Number(units.collected),
    unitsAwaitingPickup: Number(units.awaiting),
    tracking,
    customers: count("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
    vendors: count("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor'"),
    pendingVendors: count("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor' AND vendor_status = 'pending'"),
    liveProducts: count("SELECT COUNT(*) AS n FROM products WHERE status = 'approved'"),
    totalProducts: count('SELECT COUNT(*) AS n FROM products'),
    pendingProducts: count("SELECT COUNT(*) AS n FROM products WHERE status = 'pending'"),
    lowStock: count("SELECT COUNT(*) AS n FROM products WHERE status = 'approved' AND stock > 0 AND stock <= 3"),
    outOfStock: count("SELECT COUNT(*) AS n FROM products WHERE status = 'approved' AND stock <= 0"),
    stockUnits: (db.prepare("SELECT COALESCE(SUM(stock),0) AS n FROM products WHERE status = 'approved'").get() as { n: number }).n,
    totalReviews: count('SELECT COUNT(*) AS n FROM reviews'),
    avgRating: Math.round(Number((db.prepare('SELECT COALESCE(AVG(rating),0) AS n FROM reviews').get() as { n: number }).n) * 10) / 10,
    salesByDay: last7,
    ordersByStatus: statusRows.map((r) => ({ status: r.status, n: Number(r.orders) })),
    topProducts: top,
    recentOrders: recentIds.map((r) => hydrateOrder(r.id)).filter(Boolean),
  });
}
