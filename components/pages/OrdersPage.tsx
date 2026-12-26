'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, ArrowRight, CircleCheck, Clock, Copy, MapPin, MessageSquareText, Package, ReceiptText, ShoppingBag, Ticket,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { Alert, AppLink, EmptyState, ProductImage, Spinner, StatusPill } from '../ui';
import { formatDate, formatDateTime, naira } from '@/lib/format';
import type { Order } from '@/lib/types';

function paymentLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid with Paystack';
    case 'test':
      return 'Test payment';
    case 'refunded':
      return 'Refunded';
    case 'failed':
      return 'Payment failed';
    default:
      return 'Payment pending';
  }
}

function paymentTone(status: string): string {
  if (status === 'paid') return 'pay-paid';
  if (status === 'test') return 'pay-test';
  if (status === 'pending') return 'pay-pending';
  if (status === 'failed') return 'pay-failed';
  return 'pay-refunded';
}

function SignInPrompt({ next, title, text }: { next: string; title: string; text: string }) {
  const { openAuth } = useStore();
  return (
    <div className="container page-pad">
      <EmptyState
        icon={<ReceiptText size={28} />}
        title={title}
        text={text}
        action={<button type="button" className="btn btn-primary" onClick={() => openAuth('login', next)}>Sign in <ArrowRight size={16} /></button>}
      />
    </div>
  );
}

export default function OrdersPage() {
  const { user, authReady, query, openAuth } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch('/api/orders', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setOrders(data.orders || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authReady]);

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 140 }} /></div>;
  }
  if (!user) return <SignInPrompt next="/orders" title="Sign in to see your orders" text="Your orders, pickup codes and reviews live in your account." />;

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">From cart to collection</span>
        <h1>Your orders</h1>
        <p>Track each order, see when it is ready and confirm collection with your order code.</p>
      </div>

      {query.get('payment') === 'failed' && (
        <div style={{ marginBottom: 18 }}><Alert tone="error">A payment was not completed. You have not been charged. Open the order to see its status.</Alert></div>
      )}

      {loading ? (
        <div className="orders-list">
          {[0, 1].map((i) => <div key={i} className="sk sk-line" style={{ height: 150 }} />)}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package size={30} />}
          title="No orders yet"
          text="When you place an order, it will appear here with its pickup point and status."
          action={<AppLink href="/search" className="btn btn-primary">Find something you like <ArrowRight size={16} /></AppLink>}
        />
      ) : (
        <div className="orders-list">
          {orders.map((o, idx) => (
            <article className="order-card" key={o.id} data-reveal style={{ ['--d' as string]: `${idx * 50}ms` }}>
              <div className="order-card-head">
                <div>
                  <strong>{o.order_ref}</strong>
                  <span>{formatDate(o.created_at)} · {o.items?.reduce((s, i) => s + i.qty, 0) || 0} items</span>
                </div>
                <div className="order-badges">
                  <StatusPill status={o.status} />
                  <span className={`pay-chip ${paymentTone(o.payment_status)}`}>{paymentLabel(o.payment_status)}</span>
                </div>
              </div>
              <div className="order-card-body">
                <div className="order-thumbs">
                  {(o.items || []).slice(0, 4).map((i) => (
                    <span key={i.id}><ProductImage src={i.image} alt={i.title} /></span>
                  ))}
                  {(o.items?.length || 0) > 4 && <span className="more-thumb">+{(o.items?.length || 0) - 4}</span>}
                </div>
                <div className="order-card-info">
                  <strong>{o.items?.map((i) => i.title).slice(0, 2).join(', ')}{(o.items?.length || 0) > 2 ? '…' : ''}</strong>
                  <span><MapPin size={14} /> {o.pickup_name}</span>
                </div>
                <div className="order-card-total">
                  <span>Total</span>
                  <strong>{naira(o.total)}</strong>
                </div>
                <div className="order-card-actions">
                  <AppLink href={`/order/${o.id}`} className="btn btn-dark btn-sm">View order <ArrowRight size={15} /></AppLink>
                  {o.status === 'Ready for pickup' && <AppLink href={`/order/${o.id}`} className="btn btn-primary btn-sm">Confirm pickup</AppLink>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrderDetailPage({ id }: { id: string }) {
  const { user, authReady, query, navigate, toast, bump } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [code, setCode] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setConfirmError('');
    fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok || !data.order) {
          setNotFound(true);
          setOrder(null);
          return;
        }
        setOrder(data.order);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, user, authReady]);

  async function confirmPickup(e: React.FormEvent) {
    e.preventDefault();
    setConfirmError('');
    if (!order) return;
    if (!code.trim()) {
      setConfirmError('Enter the 6-digit order code.');
      return;
    }
    setConfirmBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setConfirmError(data.error || 'We could not confirm collection.');
        return;
      }
      setOrder(data.order);
      setCode('');
      toast('Collection confirmed. Enjoy your item!');
      bump();
    } catch {
      setConfirmError('We could not reach the server. Please try again.');
    } finally {
      setConfirmBusy(false);
    }
  }

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 140 }} /></div>;
  }
  if (!user) return <SignInPrompt next={`/order/${id}`} title="Sign in to see this order" text="Order details and pickup codes are only shown to the account that placed the order." />;

  if (loading) {
    return (
      <div className="container page-pad">
        <div className="sk sk-line" style={{ width: 240, marginBottom: 18 }} />
        <div className="sk sk-line" style={{ width: '100%', height: 120, marginBottom: 18 }} />
        <div className="order-detail-layout">
          <div className="sk sk-line" style={{ height: 320 }} />
          <div className="sk sk-line" style={{ height: 320 }} />
        </div>
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<Package size={30} />}
          title="We could not find that order"
          text="Check that you are signed in to the account that placed it."
          action={<AppLink href="/orders" className="btn btn-primary">Back to your orders</AppLink>}
        />
      </div>
    );
  }

  const flow = ['Placed', 'Confirmed', 'Ready for pickup', 'Collected'];
  const stopped = order.status === 'Cancelled' || order.status === 'Refunded';
  const currentIndex = flow.indexOf(order.status);
  const newOrder = query.get('new') === '1';
  const paymentFailed = query.get('payment') === 'failed';
  const eventFor = (status: string) => (order.events || []).find((e) => e.status === status);
  const unreviewed = (order.items || []).filter((i) => i.reviewed === 0 && i.product_id);

  return (
    <div className="container page-pad">
      <AppLink href="/orders" className="back-link"><ArrowLeft size={16} /> All orders</AppLink>
      <div className="order-detail-head">
        <div>
          <span className="eyebrow">Order {order.order_ref}</span>
          <h1>{order.status === 'Collected' ? 'Collected. Thank you!' : order.status === 'Ready for pickup' ? 'Your order is ready for pickup' : stopped ? `Order ${order.status.toLowerCase()}` : 'Order details'}</h1>
          <p>Placed on {formatDateTime(order.created_at)} for {order.customer_name}</p>
        </div>
        <div className="order-badges">
          <StatusPill status={order.status} />
          <span className={`pay-chip ${paymentTone(order.payment_status)}`}>{paymentLabel(order.payment_status)}</span>
        </div>
      </div>

      {newOrder && !paymentFailed && (
        <div style={{ marginBottom: 18 }}>
          <Alert tone="ok">
            {order.payment_status === 'paid'
              ? 'Payment confirmed. Your order is placed, and we will update it as it moves to pickup.'
              : order.payment_status === 'test'
                ? 'Order placed with a test payment. Paystack is not connected yet, so no real money was charged.'
                : 'Your order was received. Payment is still pending, so it is not confirmed yet.'}
          </Alert>
        </div>
      )}
      {paymentFailed && (
        <div style={{ marginBottom: 18 }}>
          <Alert tone="error">Payment was not completed. You have not been charged. You can return to your cart and try again.</Alert>
        </div>
      )}

      {!stopped ? (
        <div className="order-progress" data-reveal>
          {flow.map((step, i) => {
            const done = i <= currentIndex;
            const ev = eventFor(step);
            return (
              <div key={step} className={`op-step${done ? ' done' : ''}${i === currentIndex ? ' current' : ''}`}>
                <span className="op-dot">{done ? <CircleCheck size={18} /> : <span>{i + 1}</span>}</span>
                <div>
                  <strong>{step}</strong>
                  <small>{ev ? formatDateTime(ev.created_at) : i > currentIndex ? 'Pending' : ''}</small>
                </div>
                {i < flow.length - 1 && <span className="op-line" />}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stopped-note" data-reveal>
          <Alert tone="error">
            This order is {order.status.toLowerCase()}. {order.stock_restored ? 'Reserved stock and any voucher use were released.' : ''} Contact support if you need help.
          </Alert>
        </div>
      )}

      <div className="order-detail-layout">
        <div className="order-detail-main">
          {order.status === 'Ready for pickup' && (
            <section className="collect-card ready" data-reveal>
              <div className="collect-head">
                <div>
                  <span className="eyebrow">{order.fulfilment === 'delivery' ? 'Ready for delivery' : 'Ready for pickup'}</span>
                  <h2>Your order code</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(order.order_code).then(() => toast('Order code copied.')).catch(() => {});
                  }}
                >
                  <Copy size={15} /> Copy
                </button>
              </div>
              <div className="order-code" aria-label={`Order code ${order.order_code.split('').join(' ')}`}>
                {order.order_code.split('').map((d, i) => <span key={i}>{d}</span>)}
              </div>
              {order.fulfilment === 'delivery' ? (
                <p>Your order is ready to go to <strong>{order.delivery_address}</strong> ({order.delivery_location}). Give this code to the delivery rider when your item arrives, then enter the code below to confirm.</p>
              ) : (
                <p>Go to <strong>{order.pickup_name}</strong>, {order.pickup_address}. Show this code to the pickup staff, collect your item, then enter the code below to confirm.</p>
              )}
              <form className="confirm-form" onSubmit={confirmPickup}>
                <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="Enter 6-digit code" aria-label="6-digit order code" />
                <button type="submit" className="btn btn-primary" disabled={confirmBusy || code.length !== 6}>
                  {confirmBusy ? <Spinner size={16} /> : <CircleCheck size={17} />} Confirm collection
                </button>
              </form>
              {confirmError && <p className="field-error">{confirmError}</p>}
            </section>
          )}

          {order.status === 'Collected' && (
            <section className="collect-card collected" data-reveal>
              <div className="collect-done"><CircleCheck size={26} /></div>
              <div>
                <h2>Collected on {formatDateTime(eventFor('Collected')?.created_at || order.updated_at)}</h2>
                <p>We hope you love it. Share your experience so the next shopper can choose well.</p>
                {unreviewed.length > 0 ? (
                  <AppLink href="/reviews" className="btn btn-primary"><MessageSquareText size={16} /> Review your items ({unreviewed.length})</AppLink>
                ) : (
                  <span className="muted">All items from this order have been reviewed. Thank you.</span>
                )}
              </div>
            </section>
          )}

          {order.status === 'Placed' && order.payment_status === 'pending' && (
            <section className="collect-card pending" data-reveal>
              <Clock size={24} />
              <div>
                <h2>Payment is still pending</h2>
                <p>This order is not confirmed until payment goes through. If you still have the items in your cart, you can return and try again.</p>
                <AppLink href="/cart" className="btn btn-outline btn-sm">Back to cart</AppLink>
              </div>
            </section>
          )}

          {order.status === 'Placed' && order.payment_status !== 'pending' && (
            <section className="collect-card pending" data-reveal>
              <Clock size={24} />
              <div>
                <h2>We are getting your order ready</h2>
                <p>Your order has been received. When it is packed and ready at your pickup point, the status will change to “Ready for pickup” and your collection code will appear here.</p>
              </div>
            </section>
          )}
          {order.status === 'Confirmed' && (
            <section className="collect-card pending" data-reveal>
              <Clock size={24} />
              <div>
                <h2>Your order is confirmed</h2>
                <p>We are packing it now. Your collection code will appear here as soon as the status changes to “Ready for pickup”.</p>
              </div>
            </section>
          )}

          <section className="order-card detail-card" data-reveal>
            <div className="order-card-head"><h2>Items in this order</h2></div>
            <div className="order-item-list">
              {(order.items || []).map((item) => (
                <div className="order-item" key={item.id}>
                  <span className="order-item-thumb"><ProductImage src={item.image} alt={item.title} /></span>
                  <div className="order-item-info">
                    {item.slug ? <AppLink href={`/product/${item.slug}`} className="cart-item-title">{item.title}</AppLink> : <strong>{item.title}</strong>}
                    <span className="cart-item-opts">
                      {item.size && <span>Size: <strong>{item.size}</strong></span>}
                      {item.color && <span>Colour: <strong>{item.color}</strong></span>}
                    </span>
                    <small>{naira(item.price)} × {item.qty}</small>
                    {order.status === 'Collected' && item.product_id ? (
                      item.reviewed ? <span className="reviewed-note"><CircleCheck size={14} /> Review submitted</span> : <AppLink href="/reviews" className="inline-link">Write a review</AppLink>
                    ) : null}
                  </div>
                  <strong>{naira(item.price * item.qty)}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="order-card detail-card" data-reveal>
            <div className="order-card-head"><h2>Order activity</h2></div>
            <div className="activity-list">
              {(order.events || []).map((ev) => (
                <div key={ev.id} className="activity-row">
                  <span className="activity-dot" />
                  <div><strong>{ev.status}</strong><p>{ev.note}</p><small>{formatDateTime(ev.created_at)}</small></div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="order-detail-side">
          <section className="summary-card" data-reveal>
            {order.fulfilment === 'delivery' ? (
              <>
                <h3><MapPin size={17} /> Delivery details</h3>
                <strong className="pickup-name">{order.delivery_location || order.pickup_name}</strong>
                <p className="pickup-address">{order.delivery_address || order.pickup_address}</p>
                <p className="pickup-hours"><Clock size={14} /> Delivery within Port Harcourt</p>
              </>
            ) : (
              <>
                <h3><MapPin size={17} /> Pickup point</h3>
                <strong className="pickup-name">{order.pickup_name}</strong>
                <p className="pickup-address">{order.pickup_address}</p>
                <p className="pickup-hours"><Clock size={14} /> {order.pickup_hours}</p>
              </>
            )}
          </section>

          <section className="summary-card" data-reveal>
            <h3><ShoppingBag size={17} /> Payment summary</h3>
            <div className="summary-row"><span>Subtotal</span><strong>{naira(order.subtotal)}</strong></div>
            {order.discount > 0 && <div className="summary-row discount"><span>Voucher {order.voucher_code ? `(${order.voucher_code})` : ''}</span><strong>−{naira(order.discount)}</strong></div>}
            {order.fulfilment === 'delivery' ? (
              <div className="summary-row"><span>Delivery{order.delivery_location ? ` (${order.delivery_location})` : ''}</span><strong>{naira(order.delivery_fee || 0)}</strong></div>
            ) : (
              <div className="summary-row"><span>Pickup</span><span className="free">Free</span></div>
            )}
            <div className="summary-total"><span>Total</span><strong>{naira(order.total)}</strong></div>
            <div className="pay-status-line"><Ticket size={15} /> <span className={`pay-chip ${paymentTone(order.payment_status)}`}>{paymentLabel(order.payment_status)}</span></div>
            {order.payment_status === 'test' && <p className="summary-help">This order used a test payment because Paystack is not connected yet. No real money was charged.</p>}
            {order.payment_status === 'pending' && <p className="summary-help">Payment has not been confirmed. Keep your cart if you want to try again.</p>}
          </section>

          <section className="summary-card" data-reveal>
            <h3>Need help?</h3>
            <p className="summary-help">Questions about pickup or your order? Visit the help page or contact support with your order reference <strong>{order.order_ref}</strong>.</p>
            <AppLink href="/help" className="btn btn-outline btn-block btn-sm">Visit help</AppLink>
          </section>
        </aside>
      </div>
    </div>
  );
}
