import { getDb } from './db';

// Business reports for the admin dashboard. All money values are in naira.

export const ORDER_STATUSES = ['Placed', 'Confirmed', 'Ready for pickup', 'Collected', 'Cancelled', 'Refunded'] as const;

export type ReportPeriodRow = {
  key: string;
  label: string;
  orders: number;
  paidOrders: number;
  sales: number;
  discounts: number;
  units: number;
};

export type ReportOrderRow = {
  order_ref: string;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  payment_status: string;
  pickup_name: string;
  items: string;
  units: number;
  subtotal: number;
  discount: number;
  voucher_code: string | null;
  total: number;
  order_code: string;
};

export type ReportStockRow = { title: string; price: number; stock: number; status: string; vendor_name: string | null };

export type Report = {
  from: string;
  to: string;
  days: number;
  generatedAt: string;
  granularity: 'day' | 'month';
  summary: {
    totalOrders: number;
    paidOrders: number;
    sales: number;
    onlineSales: number;
    testSales: number;
    subtotal: number;
    discounts: number;
    avgOrderValue: number;
    voucherOrders: number;
    unitsSold: number;
    unitsCollected: number;
    unitsAwaitingPickup: number;
    collectedOrders: number;
    pendingOrders: number;
    readyOrders: number;
    cancelledOrders: number;
    refundedOrders: number;
    totalCustomers: number;
    newCustomers: number;
    totalVendors: number;
    newVendors: number;
    pendingVendors: number;
    reviews: number;
    avgRating: number;
    liveProducts: number;
    lowStock: number;
    outOfStock: number;
    stockUnits: number;
  };
  tracking: { status: string; orders: number; units: number }[];
  periods: ReportPeriodRow[];
  topProducts: { title: string; qty: number; revenue: number }[];
  stock: ReportStockRow[];
  orders: ReportOrderRow[];
};

export function isReportDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toKey(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function buildReport(from: string, to: string): Report {
  const db = getDb();
  const paid = "o.payment_status IN ('paid','test') AND o.status NOT IN ('Cancelled','Refunded')";
  const inRange = "o.created_at >= ? AND o.created_at < date(?, '+1 day')";
  const range = [from, to];

  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  const granularity: 'day' | 'month' = days <= 62 ? 'day' : 'month';

  const num = (sql: string, ...params: unknown[]) => Number((db.prepare(sql).get(...params) as { n: number | null } | undefined)?.n || 0);

  const sum = db
    .prepare(
      `SELECT COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN ${paid} THEN 1 ELSE 0 END),0) AS paid_orders,
        COALESCE(SUM(CASE WHEN ${paid} THEN o.total ELSE 0 END),0) AS sales,
        COALESCE(SUM(CASE WHEN ${paid} AND o.payment_status = 'paid' THEN o.total ELSE 0 END),0) AS online_sales,
        COALESCE(SUM(CASE WHEN ${paid} AND o.payment_status = 'test' THEN o.total ELSE 0 END),0) AS test_sales,
        COALESCE(SUM(CASE WHEN ${paid} THEN o.subtotal ELSE 0 END),0) AS subtotal,
        COALESCE(SUM(CASE WHEN ${paid} THEN o.discount ELSE 0 END),0) AS discounts,
        COALESCE(SUM(CASE WHEN ${paid} AND o.voucher_code IS NOT NULL AND o.voucher_code != '' THEN 1 ELSE 0 END),0) AS voucher_orders,
        COALESCE(SUM(CASE WHEN ${paid} THEN 1 ELSE 0 END),0) AS paid_count
       FROM orders o WHERE ${inRange}`,
    )
    .get(...range) as Record<string, number>;

  const units = db
    .prepare(
      `SELECT COALESCE(SUM(oi.qty),0) AS units,
        COALESCE(SUM(CASE WHEN o.status = 'Collected' THEN oi.qty ELSE 0 END),0) AS collected,
        COALESCE(SUM(CASE WHEN o.status IN ('Placed','Confirmed','Ready for pickup') THEN oi.qty ELSE 0 END),0) AS awaiting
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE ${paid} AND ${inRange}`,
    )
    .get(...range) as Record<string, number>;

  const orderStatusRows = db.prepare(`SELECT o.status AS status, COUNT(*) AS n FROM orders o WHERE ${inRange} GROUP BY o.status`).all(...range) as { status: string; n: number }[];
  const unitStatusRows = db
    .prepare(`SELECT o.status AS status, COALESCE(SUM(oi.qty),0) AS n FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id WHERE ${inRange} GROUP BY o.status`)
    .all(...range) as { status: string; n: number }[];
  const statusMap = new Map(orderStatusRows.map((r) => [r.status, Number(r.n)]));
  const unitMap = new Map(unitStatusRows.map((r) => [r.status, Number(r.n)]));
  const tracking = ORDER_STATUSES.map((status) => ({ status, orders: Number(statusMap.get(status) || 0), units: Number(unitMap.get(status) || 0) }));

  // Orders and sales grouped by day, with a separate pass for units.
  const dayRows = db
    .prepare(
      `SELECT date(o.created_at) AS d, COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN ${paid} THEN 1 ELSE 0 END),0) AS paid_orders,
        COALESCE(SUM(CASE WHEN ${paid} THEN o.total ELSE 0 END),0) AS sales,
        COALESCE(SUM(CASE WHEN ${paid} THEN o.discount ELSE 0 END),0) AS discounts
       FROM orders o WHERE ${inRange} GROUP BY date(o.created_at)`,
    )
    .all(...range) as { d: string; orders: number; paid_orders: number; sales: number; discounts: number }[];
  const dayUnits = db
    .prepare(
      `SELECT date(o.created_at) AS d, COALESCE(SUM(oi.qty),0) AS units
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id WHERE ${inRange} GROUP BY date(o.created_at)`,
    )
    .all(...range) as { d: string; units: number }[];
  const unitsByDay = new Map(dayUnits.map((r) => [r.d, Number(r.units)]));

  const bucket = (day: string): string => (granularity === 'day' ? day : day.slice(0, 7));
  const buckets = new Map<string, ReportPeriodRow>();
  const emptyRow = (key: string): ReportPeriodRow => ({ key, label: key, orders: 0, paidOrders: 0, sales: 0, discounts: 0, units: 0 });
  for (const r of dayRows) {
    const key = bucket(r.d);
    const row = buckets.get(key) || emptyRow(key);
    row.orders += Number(r.orders);
    row.paidOrders += Number(r.paid_orders);
    row.sales += Number(r.sales);
    row.discounts += Number(r.discounts);
    buckets.set(key, row);
  }
  for (const [d, u] of unitsByDay) {
    const key = bucket(d);
    const row = buckets.get(key) || emptyRow(key);
    row.units += u;
    buckets.set(key, row);
  }

  // Fill the gaps so every day or month in the range shows up, even with zero sales.
  const periods: ReportPeriodRow[] = [];
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (granularity === 'day') {
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = toKey(d);
      periods.push(buckets.get(key) || emptyRow(key));
    }
  } else {
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cursor <= last) {
      const key = toKey(cursor).slice(0, 7);
      periods.push(buckets.get(key) || emptyRow(key));
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
  }

  const topProducts = db
    .prepare(
      `SELECT oi.title AS title, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE ${paid} AND ${inRange} GROUP BY oi.title ORDER BY revenue DESC LIMIT 20`,
    )
    .all(...range) as { title: string; qty: number; revenue: number }[];

  const stock = db
    .prepare(
      `SELECT p.title, p.price, p.stock, p.status, u.name AS vendor_name
       FROM products p LEFT JOIN users u ON u.id = p.vendor_id
       WHERE p.status = 'approved' ORDER BY p.stock ASC, p.title ASC LIMIT 1000`,
    )
    .all() as ReportStockRow[];

  const orders = db
    .prepare(
      `SELECT o.order_ref, o.created_at, o.customer_name, o.customer_email, o.customer_phone, o.status, o.payment_status,
        o.pickup_name, o.subtotal, o.discount, o.voucher_code, o.total, o.order_code,
        (SELECT COALESCE(SUM(oi.qty),0) FROM order_items oi WHERE oi.order_id = o.id) AS units,
        (SELECT COALESCE(GROUP_CONCAT(oi.title || ' x' || oi.qty, ', '), '') FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM orders o WHERE ${inRange} ORDER BY o.id DESC LIMIT 5000`,
    )
    .all(...range) as ReportOrderRow[];

  const reviewRow = db.prepare('SELECT COUNT(*) AS n, COALESCE(AVG(rating),0) AS avg FROM reviews WHERE created_at >= ? AND created_at < date(?, \'+1 day\')').get(...range) as { n: number; avg: number };
  const stockRow = db
    .prepare(
      `SELECT COUNT(*) AS live, COALESCE(SUM(stock),0) AS units,
        COALESCE(SUM(CASE WHEN stock > 0 AND stock <= 3 THEN 1 ELSE 0 END),0) AS low,
        COALESCE(SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END),0) AS out
       FROM products WHERE status = 'approved'`,
    )
    .get() as { live: number; units: number; low: number; out: number };

  const paidOrders = Number(sum.paid_orders || 0);
  const sales = Number(sum.sales || 0);

  return {
    from,
    to,
    days,
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    granularity,
    summary: {
      totalOrders: Number(sum.total_orders || 0),
      paidOrders,
      sales,
      onlineSales: Number(sum.online_sales || 0),
      testSales: Number(sum.test_sales || 0),
      subtotal: Number(sum.subtotal || 0),
      discounts: Number(sum.discounts || 0),
      avgOrderValue: paidOrders ? Math.round(sales / paidOrders) : 0,
      voucherOrders: Number(sum.voucher_orders || 0),
      unitsSold: Number(units.units || 0),
      unitsCollected: Number(units.collected || 0),
      unitsAwaitingPickup: Number(units.awaiting || 0),
      collectedOrders: Number(statusMap.get('Collected') || 0),
      pendingOrders: Number(statusMap.get('Placed') || 0),
      readyOrders: Number(statusMap.get('Ready for pickup') || 0),
      cancelledOrders: Number(statusMap.get('Cancelled') || 0),
      refundedOrders: Number(statusMap.get('Refunded') || 0),
      totalCustomers: num("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
      newCustomers: num("SELECT COUNT(*) AS n FROM users WHERE role = 'customer' AND created_at >= ? AND created_at < date(?, '+1 day')", ...range),
      totalVendors: num("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor'"),
      newVendors: num("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor' AND created_at >= ? AND created_at < date(?, '+1 day')", ...range),
      pendingVendors: num("SELECT COUNT(*) AS n FROM users WHERE role = 'vendor' AND vendor_status = 'pending'"),
      reviews: Number(reviewRow.n || 0),
      avgRating: Math.round(Number(reviewRow.avg || 0) * 10) / 10,
      liveProducts: Number(stockRow.live || 0),
      lowStock: Number(stockRow.low || 0),
      outOfStock: Number(stockRow.out || 0),
      stockUnits: Number(stockRow.units || 0),
    },
    tracking,
    periods,
    topProducts,
    stock,
    orders,
  };
}
