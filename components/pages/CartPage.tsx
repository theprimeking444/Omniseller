'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../StoreContext';
import { AppLink, EmptyState, Modal, ProductImage } from '../ui';
import { naira } from '@/lib/format';
import type { Product } from '@/lib/types';

export default function CartPage() {
  const { cart, updateQty, removeFromCart, openAuth, user, navigate, cartLoaded, dataVersion } = useStore();
  const [live, setLive] = useState<Record<number, Product>>({});
  const [checked, setChecked] = useState(false);
  const [toRemove, setToRemove] = useState<{ productId: number; size: string | null; color: string | null; title: string } | null>(null);

  const ids = useMemo(() => Array.from(new Set(cart.map((i) => i.productId))), [cart]);

  useEffect(() => {
    if (!ids.length) {
      setLive({});
      setChecked(true);
      return;
    }
    let cancelled = false;
    setChecked(false);
    fetch(`/api/products?ids=${ids.join(',')}&limit=100`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const map: Record<number, Product> = {};
        for (const p of (data.products || []) as Product[]) map[p.id] = p;
        setLive(map);
      })
      .catch(() => {
        /* fall back to saved cart values */
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ids, dataVersion]);

  const lines = cart.map((item) => {
    const p = live[item.productId];
    const price = p ? p.price : item.price;
    const stock = p ? p.stock : item.stock;
    const unavailable = checked && (!p || p.stock <= 0);
    const tooMany = checked && !!p && !unavailable && item.qty > p.stock;
    return { item, price, stock, unavailable, tooMany, image: p?.images?.[0] || item.image, slug: p?.slug || item.slug, title: p?.title || item.title };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.item.qty, 0);
  const blocked = lines.some((l) => l.unavailable || l.tooMany);
  const count = cart.reduce((sum, i) => sum + i.qty, 0);

  if (!cartLoaded) {
    return (
      <div className="container page-pad">
        <div className="sk sk-title" style={{ width: 220 }} />
        <div className="sk sk-line" style={{ width: '100%', height: 96, marginTop: 20 }} />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="container page-pad">
        <div className="page-head"><span className="eyebrow">Almost yours</span><h1>Your cart</h1></div>
        <EmptyState
          icon={<ShoppingBag size={30} />}
          title="Your cart is empty."
          text="Popular items sell fast. Add your favorites before they're gone."
          action={<AppLink href="/search" className="btn btn-primary">Shop Now! <ArrowRight size={16} /></AppLink>}
        />
      </div>
    );
  }

  function checkout() {
    if (blocked) return;
    if (!user) {
      openAuth('login', '/checkout');
      return;
    }
    navigate('/checkout');
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Almost yours</span>
        <h1>Your cart</h1>
        <p>{count} {count === 1 ? 'item' : 'items'} saved on this device. Prices are confirmed again at checkout.</p>
      </div>

      <div className="cart-layout">
        <div className="cart-list">
          {lines.map(({ item, price, stock, unavailable, tooMany, image, slug, title }, index) => (
            <article className="cart-item" key={`${item.productId}-${item.size || ''}-${item.color || ''}`} data-reveal style={{ ['--d' as string]: `${index * 50}ms` }}>
              <AppLink href={`/product/${slug}`} className="cart-thumb">
                <ProductImage src={image} alt={title} />
              </AppLink>
              <div className="cart-item-info">
                <AppLink href={`/product/${slug}`} className="cart-item-title">{title}</AppLink>
                <div className="cart-item-opts">
                  {item.size && <span>Size: <strong>{item.size}</strong></span>}
                  {item.color && <span>Colour: <strong>{item.color}</strong></span>}
                </div>
                <span className="cart-unit">{naira(price)} each</span>
                {unavailable && <span className="cart-warn">This item is no longer available. Remove it to continue.</span>}
                {tooMany && <span className="cart-warn">Only {stock} left. Lower the quantity to continue.</span>}
                {!unavailable && !tooMany && checked && stock <= 5 && <span className="cart-low">Only {stock} left</span>}
              </div>
              <div className="cart-item-end">
                <div className="qty-stepper">
                  <button type="button" onClick={() => updateQty(item.productId, item.size, item.color, item.qty - 1)} disabled={item.qty <= 1} aria-label={`Decrease quantity of ${title}`}><Minus size={15} /></button>
                  <span>{item.qty}</span>
                  <button type="button" onClick={() => updateQty(item.productId, item.size, item.color, item.qty + 1)} disabled={item.qty >= Math.max(1, stock)} aria-label={`Increase quantity of ${title}`}><Plus size={15} /></button>
                </div>
                <strong className="cart-line-total">{naira(price * item.qty)}</strong>
                <button type="button" className="cart-remove" onClick={() => setToRemove({ productId: item.productId, size: item.size, color: item.color, title })}>
                  <Trash2 size={15} /> Remove
                </button>
              </div>
            </article>
          ))}
          <AppLink href="/search" className="text-link cart-continue">Continue shopping <ArrowRight size={15} /></AppLink>
        </div>

        <aside className="summary-card" data-reveal>
          <h3>Order summary</h3>
          <div className="summary-row"><span>Subtotal</span><strong>{naira(subtotal)}</strong></div>
          <div className="summary-row"><span>Pickup</span><span className="free">Free</span></div>
          <div className="summary-note">Pick up at UNIPORT or CHOBA for free. Delivery charges apply and show at checkout.</div>
          <div className="summary-total"><span>Total</span><strong>{naira(subtotal)}</strong></div>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={checkout} disabled={blocked || !checked}>
            Go to checkout <ArrowRight size={18} />
          </button>
          {!user && <p className="summary-help">Sign in is required during checkout. Your cart stays exactly as it is while you sign in.</p>}
          {blocked && <p className="summary-help error-text">Remove or adjust the items in red before checkout.</p>}
          <div className="summary-voucher"><AppLink href="/vouchers" className="inline-link">Have a voucher?</AppLink> Apply it on the checkout page.</div>
          <div className="summary-secure"><ShieldCheck size={16} /> Secure payment with Paystack</div>
        </aside>
      </div>

      <Modal open={!!toRemove} onClose={() => setToRemove(null)} title="Remove this item?">
        {toRemove && (
          <div className="cart-remove-modal">
            <p className="cart-remove-q">Are you sure you want to remove <strong>{toRemove.title}</strong> from your cart? <span aria-hidden="true">😢</span></p>
            <p className="summary-help">Popular items sell fast. Once it is gone, another shopper can take it.</p>
            <div className="cart-remove-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  removeFromCart(toRemove.productId, toRemove.size, toRemove.color);
                  setToRemove(null);
                }}
              >
                Remove / Keep shopping
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setToRemove(null);
                  checkout();
                }}
              >
                Continue to checkout <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
