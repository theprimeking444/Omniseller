import { getDb } from './db';
import type { Order, OrderEvent, OrderItem } from './types';

export function hydrateOrder(orderId: number): Order | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const items = db
    .prepare(
      `SELECT oi.*, p.slug AS slug, p.is_sample AS is_sample
       FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ? ORDER BY oi.id ASC`,
    )
    .all(orderId) as OrderItem[];
  const events = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id ASC').all(orderId) as OrderEvent[];
  return { ...(row as unknown as Order), items, events };
}

export function orderWithItems(orderId: number): Order | null {
  return hydrateOrder(orderId);
}
