'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BadgeCheck, CreditCard, Lock, MapPin, ShieldCheck, ShoppingBag, Ticket, Truck, X,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, EmptyState, ProductImage, Spinner } from '../ui';
import { formatTime, naira, pickupHours } from '@/lib/format';
import type { DeliveryLocation, PickupPoint, Product } from '@/lib/types';

export default function CheckoutPage() {
  const { user, authReady, refreshUser, cart, cartLoaded, clearCart, navigate, config, theme, toast, bump } = useStore();
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [pointsLoading, setPointsLoading] = useState(true);
  const [deliveries, setDeliveries] = useState<DeliveryLocation[]>([]);
  const [method, setMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryId, setDeliveryId] = useState<number | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [live, setLive] = useState<Record<number, Product>>({});
  const [liveChecked, setLiveChecked] = useState(false);
  const [pickupId, setPickupId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [voucherInput, setVoucherInput] = useState('');
  const [voucher, setVoucher] = useState<{ code: string; discount: number; description: string } | null>(null);
  const [voucherError, setVoucherError] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name || '');
      setEmail((v) => v || user.email || '');
      setPhone((v) => v || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/pickup-points', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list = (data.points || []) as PickupPoint[];
        setPoints(list);
        setPickupId((id) => id ?? (list[0]?.id || null));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPointsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/delivery-locations', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list = (data.locations || []) as DeliveryLocation[];
        setDeliveries(list);
        setDeliveryId((id) => id ?? (list[0]?.id || null));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const ids = useMemo(() => Array.from(new Set(cart.map((i) => i.productId))), [cart]);

  useEffect(() => {
    if (!ids.length) {
      setLive({});
      setLiveChecked(true);
      return;
    }
    let cancelled = false;
    setLiveChecked(false);
    fetch(`/api/products?ids=${ids.join(',')}&limit=100`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const map: Record<number, Product> = {};
        for (const p of (data.products || []) as Product[]) map[p.id] = p;
        setLive(map);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLiveChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const lines = cart.map((item) => {
    const p = live[item.productId];
    const price = p ? p.price : item.price;
    const unavailable = liveChecked && (!p || p.stock < item.qty);
    return { item, price, unavailable, image: p?.images?.[0] || item.image, title: p?.title || item.title };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.item.qty, 0);
  const discount = voucher ? Math.min(voucher.discount, subtotal) : 0;
  const blocked = lines.some((l) => l.unavailable);
  const chosenDelivery = deliveries.find((d) => d.id === deliveryId) || null;
  const zoneGroups = useMemo(() => {
    const map = new Map<string, DeliveryLocation[]>();
    for (const d of deliveries) {
      const zone = (d.zone || '').trim() || 'Other areas';
      if (!map.has(zone)) map.set(zone, []);
      map.get(zone)!.push(d);
    }
    return Array.from(map.entries()).map(([zone, items]) => ({
      zone,
      items,
      amount: Math.max(...items.map((i) => Number(i.amount) || 0)),
    }));
  }, [deliveries]);
  const deliveryFee = method === 'delivery' && chosenDelivery ? Number(chosenDelivery.amount) : 0;
  const total = Math.max(0, subtotal - discount) + deliveryFee;
  const hasVendorItems = lines.some((l) => {
    const p = live[l.item.productId];
    return Boolean(p && p.vendor_id != null);
  });

  async function applyVoucher() {
    setVoucherError('');
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherError('Enter a voucher code first.');
      return;
    }
    setVoucherBusy(true);
    try {
      const res = await fetch('/api/vouchers/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVoucher(null);
        setVoucherError(data.error || 'We could not apply that voucher.');
        return;
      }
      setVoucher({ code: data.voucher.code, discount: Number(data.discount), description: data.voucher.description });
      setVoucherInput('');
      toast(`${data.voucher.code} applied. You saved ${naira(Number(data.discount))}.`);
    } catch {
      setVoucherError('We could not check that voucher. Check your connection and try again.');
    } finally {
      setVoucherBusy(false);
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (blocked) {
      setError('Some items in your cart are no longer available. Go back to your cart to fix them.');
      return;
    }
    if (method === 'pickup' && !pickupId) {
      setError('Choose a pickup point.');
      return;
    }
    if (method === 'delivery') {
      if (!deliveryId || !chosenDelivery) {
        setError('Choose a delivery area in Port Harcourt.');
        return;
      }
      if (deliveryAddress.trim().length < 10) {
        setError('Enter your full delivery address in Port Harcourt.');
        return;
      }
    }
    if (name.trim().length < 2) {
      setError('Enter the name on the order.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address for your receipt.');
      return;
    }
    if (!/^[0-9+\-\s]{7,20}$/.test(phone.trim())) {
      setError('Enter a valid phone number so pickup staff can reach you.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((i) => ({ productId: i.productId, qty: i.qty, size: i.size, color: i.color })),
          fulfilment: method,
          pickupPointId: method === 'pickup' ? pickupId : undefined,
          deliveryLocationId: method === 'delivery' ? deliveryId : undefined,
          deliveryAddress: method === 'delivery' ? deliveryAddress.trim() : undefined,
          voucherCode: voucher?.code || '',
          customer: { name: name.trim(), email: email.trim(), phone: phone.trim() },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not place your order. Please try again.');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl as string;
        return;
      }
      // Test payment path: the server has already marked this order as placed.
      clearCart();
      toast('Order placed with a test payment.');
      bump();
      navigate(`/order/${data.order.id}?new=1`);
    } catch {
      setError('We could not reach the server. Check your connection and try again. You have not been charged.');
    } finally {
      setBusy(false);
    }
  }

  if (!authReady || !cartLoaded) {
    return (
      <div className="container page-pad">
        <div className="sk sk-title" style={{ width: 260, marginBottom: 22 }} />
        <div className="checkout-layout">
          <div className="sk sk-line" style={{ height: 420 }} />
          <div className="sk sk-line" style={{ height: 340 }} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page-pad">
        <div className="page-head">
          <span className="eyebrow">One last step</span>
          <h1>Sign in to complete your order</h1>
          <p>Your cart is safe. Sign in or create an account, and you will come straight back here.</p>
        </div>
        <div className="checkout-auth-layout">
          <div className="checkout-auth-card" data-reveal>
            <div className="auth-lock"><Lock size={18} /> Secure checkout</div>
            <AuthForm
              mode={authMode}
              onModeChange={setAuthMode}
              next="/checkout"
              showHeading={false}
              onSuccess={async () => {
                await refreshUser();
                bump();
                toast('You are back at checkout. Your cart is intact.');
              }}
            />
          </div>
          <aside className="summary-card checkout-mini-summary" data-reveal>
            <h3>Your cart ({cart.reduce((s, i) => s + i.qty, 0)})</h3>
            {cart.length === 0 ? (
              <p className="muted">Your cart is empty. <AppLink href="/search" className="inline-link">Browse products</AppLink>.</p>
            ) : (
              <>
                <div className="mini-cart-list">
                  {cart.map((i) => (
                    <div key={`${i.productId}-${i.size || ''}-${i.color || ''}`} className="mini-cart-row">
                      <span className="mini-cart-thumb"><ProductImage src={i.image} alt={i.title} /></span>
                      <div><strong>{i.title}</strong><small>{[i.size, i.color].filter(Boolean).join(' · ')} × {i.qty}</small></div>
                      <span>{naira(i.price * i.qty)}</span>
                    </div>
                  ))}
                </div>
                <div className="summary-total"><span>Estimated total</span><strong>{naira(subtotal)}</strong></div>
              </>
            )}
            <p className="summary-help">Sign in is required during checkout. Your cart stays exactly as it is, and you come straight back here.</p>
          </aside>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<ShoppingBag size={30} />}
          title="Your cart is empty"
          text="Add something you like, then come back here to choose a pickup point and pay."
          action={<AppLink href="/search" className="btn btn-primary">Browse products <ArrowRight size={16} /></AppLink>}
        />
      </div>
    );
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Secure checkout</span>
        <h1>Checkout</h1>
        <p>Choose pickup at UNIPORT or CHOBA, or delivery within Port Harcourt. Check your details and pay securely.</p>
      </div>

      <div className="checkout-steps">
        <span className="done"><CheckMark /> Cart</span>
        <i />
        <span className="on"><b>2</b> Details &amp; pickup</span>
        <i />
        <span><b>3</b> Payment</span>
      </div>

      {error && <div className="checkout-alert"><Alert tone="error">{error}</Alert></div>}
      {blocked && liveChecked && (
        <div className="checkout-alert">
          <Alert tone="error">
            Some items in your cart are no longer available in the quantity you chose. <AppLink href="/cart" className="inline-link">Return to cart</AppLink>.
          </Alert>
        </div>
      )}

      <form className="checkout-layout" onSubmit={placeOrder} noValidate>
        <div className="checkout-main">
          <section className="checkout-card" data-reveal>
            <div className="checkout-card-head">
              <span className="step-num">1</span>
              <div><h2>Contact details</h2><p>For your receipt and pickup updates.</p></div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="e.g. Ada Okafor" required />
              </label>
              <label className="field">
                <span>Phone number</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0803 123 4567" required />
              </label>
              <label className="field field-wide">
                <span>Email address</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
              </label>
            </div>
          </section>

          <section className="checkout-card" data-reveal>
            <div className="checkout-card-head">
              <span className="step-num">2</span>
              <div><h2>Pickup or delivery</h2><p>Pick up at a point for free, or get it delivered within Port Harcourt. We will tell you here and on your order page when your order is ready.</p></div>
            </div>
            <div className="inline-actions" style={{ marginBottom: 14 }}>
              <button type="button" className={`btn ${method === 'pickup' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setMethod('pickup')}><MapPin size={16} /> Pickup point</button>
              <button type="button" className={`btn ${method === 'delivery' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setMethod('delivery')}><Truck size={16} /> Delivery in Port Harcourt</button>
            </div>
            {method === 'pickup' ? (
              <>
                {pointsLoading ? (
                  <div className="sk sk-line" style={{ width: '100%', height: 96 }} />
                ) : points.length === 0 ? (
                  <Alert tone="error">No pickup points are open right now. Please check back shortly.</Alert>
                ) : (
                  <div className="pickup-list">
                    {points.map((p) => (
                      <label key={p.id} className={`pickup-option${pickupId === p.id ? ' on' : ''}`}>
                        <input type="radio" name="pickup" checked={pickupId === p.id} onChange={() => setPickupId(p.id)} />
                        <span className="pickup-radio" aria-hidden="true" />
                        <span className="pickup-body">
                          <strong><MapPin size={16} /> {p.name}</strong>
                          <span>{p.address}</span>
                          <small>
                            {p.weekday_open && p.weekday_close ? `${p.weekday_label} ${formatTime(p.weekday_open)} – ${formatTime(p.weekday_close)}` : ''}
                            {p.saturday_open && p.saturday_close ? ` · ${p.saturday_label} ${formatTime(p.saturday_open)} – ${formatTime(p.saturday_close)}` : ''}
                          </small>
                        </span>
                        <BadgeCheck size={19} className="pickup-check" />
                      </label>
                    ))}
                  </div>
                )}
                <div className="pickup-reminder">
                  <strong>Before you go:</strong> Wait for the “Ready for pickup” status. Bring your order code, which appears on your order page when it is ready.
                </div>
              </>
            ) : (
              <>
                {deliveries.length === 0 ? (
                  <Alert tone="error">No delivery areas are open right now. Choose a pickup point or check back shortly.</Alert>
                ) : (
                  <label className="field">
                    <span>Your delivery area in Port Harcourt</span>
                    <select value={deliveryId ?? ''} onChange={(e) => setDeliveryId(Number(e.target.value))} required>
                      <option value="" disabled>Choose your area</option>
                      {zoneGroups.map((g) => (
                        <optgroup key={g.zone} label={`${g.zone} · ${naira(g.amount)}`}>
                          {g.items.map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <small>
                      {chosenDelivery
                        ? `Delivery charge for ${chosenDelivery.name}: ${naira(chosenDelivery.amount)}.`
                        : 'Pick the area closest to you. The delivery charge shows with each zone.'}
                    </small>
                  </label>
                )}
                <label className="field" style={{ marginTop: 12 }}>
                  <span>Your delivery address</span>
                  <textarea value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} rows={3} placeholder="House number, street, area, Port Harcourt" maxLength={300} required />
                  <small>Delivery is within Port Harcourt only. Delivery charges apply to all deliveries.</small>
                </label>
              </>
            )}
            <div className="pickup-reminder">
              <strong>Pickup timing:</strong> Official Store orders placed before 11:49 PM of the current day are available for pickup the next day. Orders from other vendor stores placed before 6:00 PM are available for pickup the next day.
              {hasVendorItems ? ' Your cart has items from a vendor store.' : ' Your cart has items from the Official Store.'}
            </div>
          </section>

          <section className="checkout-card" data-reveal>
            <div className="checkout-card-head">
              <span className="step-num">3</span>
              <div><h2>Voucher</h2><p>Optional. One voucher per order.</p></div>
            </div>
            {voucher ? (
              <div className="applied-voucher">
                <Ticket size={18} />
                <div><strong>{voucher.code}</strong><small>{voucher.description} · You save {naira(discount)}</small></div>
                <button type="button" className="icon-btn" onClick={() => setVoucher(null)} aria-label="Remove voucher"><X size={17} /></button>
              </div>
            ) : (
              <div className="voucher-row">
                <input value={voucherInput} onChange={(e) => setVoucherInput(e.target.value.toUpperCase())} placeholder="Enter voucher code" aria-label="Voucher code" />
                <button type="button" className="btn btn-dark" onClick={applyVoucher} disabled={voucherBusy || subtotal <= 0}>
                  {voucherBusy ? <Spinner size={16} /> : 'Apply'}
                </button>
              </div>
            )}
            {voucherError && <p className="field-error">{voucherError}</p>}
            <div className="voucher-suggest"><AppLink href="/vouchers" className="inline-link">See available vouchers</AppLink></div>
          </section>
        </div>

        <aside className="summary-card checkout-summary" data-reveal>
          <h3>Your order</h3>
          <div className="mini-cart-list">
            {lines.map(({ item, price, image, title, unavailable }) => (
              <div key={`${item.productId}-${item.size || ''}-${item.color || ''}`} className={`mini-cart-row${unavailable ? ' has-error' : ''}`}>
                <span className="mini-cart-thumb"><ProductImage src={image} alt={title} /></span>
                <div>
                  <strong>{title}</strong>
                  <small>{[item.size, item.color].filter(Boolean).join(' · ')}{item.size || item.color ? ' · ' : ''}Qty {item.qty}</small>
                  {unavailable && <em className="cart-warn">No longer available</em>}
                </div>
                <span>{naira(price * item.qty)}</span>
              </div>
            ))}
          </div>
          <div className="summary-row"><span>Subtotal</span><strong>{naira(subtotal)}</strong></div>
          {discount > 0 && <div className="summary-row discount"><span>Voucher ({voucher?.code})</span><strong>−{naira(discount)}</strong></div>}
          {method === 'delivery' ? (
            <div className="summary-row"><span>Delivery{chosenDelivery ? ` (${chosenDelivery.name})` : ''}</span><strong>{chosenDelivery ? naira(chosenDelivery.amount) : 'Choose an area'}</strong></div>
          ) : (
            <div className="summary-row"><span>Pickup fee</span><span className="free">Free</span></div>
          )}
          <div className="summary-total"><span>Total</span><strong>{naira(total)}</strong></div>

          {!config.paystackEnabled && (
            <div className="test-pay-note">
              <strong>Test payment mode</strong>
              <p>Paystack is not connected yet, so this order uses a test payment. No real money is charged. Add <code>PAYSTACK_SECRET_KEY</code> to switch on live payments.</p>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || blocked || !liveChecked || (method === 'pickup' ? points.length === 0 : deliveries.length === 0)}>
            {busy ? <Spinner /> : <Lock size={17} />}
            {busy ? 'Placing order…' : config.paystackEnabled ? `Pay ${naira(total)} with Paystack` : `Place order · ${naira(total)}`}
          </button>
          <div className="summary-secure"><ShieldCheck size={16} /> {config.paystackEnabled ? 'You will finish payment on Paystack’s secure page.' : 'Test payment is recorded on this order only.'}</div>
          <p className="summary-help">By placing this order you agree to pick it up within 7 days of the “Ready for pickup” notice.</p>
          <AppLink href="/cart" className="text-link checkout-edit-cart">Edit cart</AppLink>
        </aside>
      </form>
    </div>
  );
}

function CheckMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.2 4.8 9 10 3.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
