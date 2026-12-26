import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  generateOrderCode,
  generateOrderRef,
  getBaseUrl,
  getCurrentUser,
  isEmail,
  jsonError,
} from '@/lib/auth';
import { hydrateOrder } from '@/lib/orders';
import { voucherDiscount, voucherProblem } from '@/lib/vouchers';
import { pickupHours } from '@/lib/format';
import type { DeliveryLocation, PickupPoint, Voucher } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type InputItem = { productId: number; qty: number; size?: string | null; color?: string | null };

function newOrderCode(db: ReturnType<typeof getDb>): string {
  for (let i = 0; i < 20; i++) {
    const code = generateOrderCode();
    if (!db.prepare('SELECT 1 FROM orders WHERE order_code = ?').get(code)) return code;
  }
  return generateOrderCode();
}

function markFailed(orderId: number, reason: string) {
  const db = getDb();
  const tx = db.transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (!order) return;
    if (!order.stock_restored) {
      const items = db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(orderId) as { product_id: number | null; qty: number }[];
      for (const item of items) {
        if (item.product_id) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.qty, item.product_id);
      }
      if (order.voucher_code) db.prepare('UPDATE vouchers SET used = MAX(0, used - 1) WHERE code = ?').run(order.voucher_code);
      db.prepare('UPDATE orders SET stock_restored = 1 WHERE id = ?').run(orderId);
    }
    db.prepare("UPDATE orders SET status = 'Cancelled', payment_status = 'failed', updated_at = datetime('now') WHERE id = ?").run(orderId);
    db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Cancelled', ?)").run(orderId, reason);
  });
  tx();
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to see your orders.', 401);
  const db = getDb();
  const rows = db.prepare('SELECT id FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id) as { id: number }[];
  return NextResponse.json({ orders: rows.map((r) => hydrateOrder(r.id)).filter(Boolean) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in to complete your order. Your cart is safe.', 401);

  let createdOrderId = 0;
  try {
    const body = await request.json();
    const rawItems = Array.isArray(body.items) ? (body.items as InputItem[]) : [];
    const pickupPointId = Number(body.pickupPointId);
    const rawVoucher = String(body.voucherCode || '').trim().toUpperCase();
    const customer = body.customer || {};
    const customerName = String(customer.name || '').trim();
    const customerEmail = String(customer.email || '').trim().toLowerCase();
    const customerPhone = String(customer.phone || '').trim();

    if (customerName.length < 2) return jsonError('Enter the name on the order.');
    if (!isEmail(customerEmail)) return jsonError('Enter a valid email address for your receipt.');
    if (!/^[0-9+\-\s]{7,20}$/.test(customerPhone)) return jsonError('Enter a valid phone number so pickup staff can reach you.');
    if (!rawItems.length) return jsonError('Your cart is empty.');
    if (rawItems.length > 40) return jsonError('This order has too many separate lines. Please split it.');

    const db = getDb();
    const fulfilment = body.fulfilment === 'delivery' ? 'delivery' : 'pickup';
    let pickup: PickupPoint | undefined;
    let deliveryLocation: DeliveryLocation | undefined;
    let deliveryAddress = '';
    let deliveryFee = 0;
    if (fulfilment === 'delivery') {
      const locationId = Number(body.deliveryLocationId);
      deliveryLocation = db.prepare('SELECT * FROM delivery_locations WHERE id = ? AND active = 1').get(locationId) as DeliveryLocation | undefined;
      if (!deliveryLocation) return jsonError('Choose an active delivery area in Port Harcourt.');
      deliveryAddress = String(body.deliveryAddress || '').trim();
      if (deliveryAddress.length < 10 || deliveryAddress.length > 300) return jsonError('Enter your full delivery address in Port Harcourt.');
      deliveryFee = Number(deliveryLocation.amount) || 0;
    } else {
      pickup = db.prepare('SELECT * FROM pickup_points WHERE id = ? AND active = 1').get(pickupPointId) as PickupPoint | undefined;
      if (!pickup) return jsonError('Choose an active pickup point.');
    }

    const seen = new Set<string>();
    const lines: { product: Record<string, unknown>; qty: number; size: string | null; color: string | null }[] = [];
    let subtotal = 0;

    for (const raw of rawItems) {
      const productId = Number(raw.productId);
      const qty = Math.round(Number(raw.qty));
      if (!Number.isFinite(productId) || !Number.isFinite(qty) || qty < 1 || qty > 20) return jsonError('One of your cart quantities is not valid.');
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown> | undefined;
      if (!product) return jsonError('One of the items in your cart is no longer available.');
      if (product.status !== 'approved') return jsonError(`“${product.title}” is not available right now.`);
      const sizes = JSON.parse(String(product.sizes || '[]')) as string[];
      const colors = JSON.parse(String(product.colors || '[]')) as string[];
      const size = raw.size ? String(raw.size) : null;
      const color = raw.color ? String(raw.color) : null;
      if (sizes.length > 0 && (!size || !sizes.includes(size))) return jsonError(`Choose a valid size for “${product.title}”.`);
      if (colors.length > 0 && (!color || !colors.includes(color))) return jsonError(`Choose a valid colour for “${product.title}”.`);
      if (Number(product.stock) < qty) return jsonError(`Only ${product.stock} left of “${product.title}”. Please lower the quantity.`);
      const key = `${productId}|${size || ''}|${color || ''}`;
      if (seen.has(key)) return jsonError('The same item and variant appears twice in the cart. Please merge the quantities.');
      seen.add(key);
      lines.push({ product, qty, size, color });
      subtotal += Number(product.price) * qty;
    }

    let voucher: Voucher | undefined;
    let discount = 0;
    if (rawVoucher) {
      voucher = db.prepare('SELECT * FROM vouchers WHERE code = ?').get(rawVoucher) as Voucher | undefined;
      if (!voucher) return jsonError('That voucher code is not valid.');
      const problem = voucherProblem(voucher, subtotal);
      if (problem) return jsonError(problem);
      discount = voucherDiscount(voucher, subtotal);
    }
    const total = Math.max(0, subtotal - discount) + deliveryFee;

    // Reserve stock and create the order atomically.
    const orderId = db.transaction(() => {
      for (const line of lines) {
        const info = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ? AND status = 'approved'").run(line.qty, Number(line.product.id), line.qty);
        if (info.changes !== 1) throw new Error(`STOCK:${String(line.product.title)}`);
      }

      const orderRef = generateOrderRef();
      const orderCode = newOrderCode(db);
      const info = db
        .prepare(
          `INSERT INTO orders (order_ref, user_id, customer_name, customer_email, customer_phone, pickup_point_id, pickup_name, pickup_address, pickup_hours, subtotal, discount, total, voucher_code, status, order_code, fulfilment, delivery_location, delivery_address, delivery_fee, payment_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placed', ?, ?, ?, ?, ?, 'pending')`,
        )
        .run(
          orderRef,
          user.id,
          customerName,
          customerEmail,
          customerPhone,
          pickup ? pickup.id : null,
          pickup ? pickup.name : `Delivery · ${deliveryLocation!.name}`,
          pickup ? pickup.address : deliveryAddress,
          pickup ? pickupHours(pickup) : 'Delivery within Port Harcourt',
          subtotal,
          discount,
          total,
          voucher ? voucher.code : null,
          orderCode,
          fulfilment,
          deliveryLocation ? deliveryLocation.name : null,
          deliveryLocation ? deliveryAddress : null,
          deliveryFee,
        );
      const id = Number(info.lastInsertRowid);
      const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, vendor_id, title, price, qty, size, color, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const line of lines) {
        const images = JSON.parse(String(line.product.images || '[]')) as string[];
        insertItem.run(
          id,
          Number(line.product.id),
          line.product.vendor_id ? Number(line.product.vendor_id) : null,
          String(line.product.title),
          Number(line.product.price),
          line.qty,
          line.size,
          line.color,
          images[0] || null,
        );
      }
      if (voucher) db.prepare('UPDATE vouchers SET used = used + 1 WHERE id = ?').run(voucher.id);
      db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Placed', ?)").run(
        id,
        fulfilment === 'delivery'
          ? `Order placed for delivery to ${deliveryLocation!.name}. Waiting for payment confirmation.`
          : 'Order placed. Waiting for payment confirmation.',
      );
      return id;
    })();
    createdOrderId = orderId;

    const secret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!secret) {
      db.prepare("UPDATE orders SET payment_status = 'test', payment_ref = ?, updated_at = datetime('now') WHERE id = ?").run(`TEST-${orderId}`, orderId);
      db.prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'Placed', ?)").run(orderId, 'Test payment recorded. Paystack is not connected yet.');
      return NextResponse.json({ order: hydrateOrder(orderId), testMode: true }, { status: 201 });
    }

    try {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
      const payRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: customerEmail,
          amount: total * 100,
          reference: order.order_ref,
          callback_url: `${getBaseUrl(request)}/api/payments/callback`,
          metadata: { order_id: orderId, customer_name: customerName },
        }),
      });
      const payData = (await payRes.json()) as { status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } };
      if (!payRes.ok || !payData.status || !payData.data?.authorization_url) {
        console.error('paystack init failed', payData);
        markFailed(orderId, 'Payment could not start. Stock was released.');
        return jsonError('Paystack could not start the payment. You have not been charged.', 502);
      }
      db.prepare('UPDATE orders SET payment_ref = ? WHERE id = ?').run(payData.data.reference || order.order_ref, orderId);
      return NextResponse.json({ order: hydrateOrder(orderId), authorizationUrl: payData.data.authorization_url, testMode: false }, { status: 201 });
    } catch (error) {
      console.error('paystack network error', error);
      markFailed(orderId, 'Payment could not start because of a network error. Stock was released.');
      return jsonError('We could not reach Paystack. You have not been charged. Please try again.', 502);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('STOCK:')) {
      if (createdOrderId) markFailed(createdOrderId, 'Stock was no longer available.');
      return jsonError(`“${message.slice(6)}” just went out of stock. Please update your cart.`, 409);
    }
    console.error('order create error', error);
    if (createdOrderId) markFailed(createdOrderId, 'The order could not be completed.');
    return jsonError('We could not place your order. Please try again.', 500);
  }
}
