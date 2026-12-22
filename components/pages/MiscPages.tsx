'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Check, CircleHelp, Clock, Copy, Heart, ImagePlus, Lock, Mail, MapPin, MessageSquareText, Package, ShieldCheck, Ticket, Trash2, UserRound, X,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, CategoryIcon, EmptyState, ProductCard, ProductGridSkeleton, ProductImage, Spinner } from '../ui';
import { formatDate, pickupHours } from '@/lib/format';
import type { PickupPoint, Product, Voucher } from '@/lib/types';

export function CategoriesPage() {
  const { categories } = useStore();
  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Find your aisle</span>
        <h1>Shop by category</h1>
        <p>Eleven lifestyle aisles, from jewellery and fragrance to shoes, bags and watches.</p>
      </div>
      {categories.length === 0 ? (
        <div className="category-grid">
          {Array.from({ length: 11 }).map((_, i) => <div className="sk sk-line" key={i} style={{ height: 126, borderRadius: 20 }} />)}
        </div>
      ) : (
        <div className="category-grid">
          {categories.map((c, i) => (
            <AppLink key={c.id} href={`/category/${c.slug}`} className="category-card" >
              <span className="cat-circle cat-circle-lg"><CategoryIcon name={c.icon} size={28} /></span>
              <div><strong>{c.name}</strong><small>Explore the aisle <ArrowRight size={13} /></small></div>
            </AppLink>
          ))}
        </div>
      )}
      <div className="category-help" data-reveal>
        <div><SearchGlyph /><div><strong>Looking for something specific?</strong><span>Use the search bar to find a product, colour or brand-free keyword.</span></div></div>
        <AppLink href="/search" className="btn btn-dark">Search all products <ArrowRight size={16} /></AppLink>
      </div>
    </div>
  );
}

function SearchGlyph() {
  return <span className="quick-icon"><Package size={20} /></span>;
}

export function WishlistPage() {
  const { user, authReady, wishlist, wishlistLoaded, openAuth, dataVersion } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const idsKey = wishlist.join(',');

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      setProducts([]);
      return;
    }
    if (!wishlistLoaded) {
      setLoading(true);
      return;
    }
    if (!wishlist.length) {
      setProducts([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/products?ids=${wishlist.join(',')}&limit=100`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list = (data.products || []) as Product[];
        const order = new Map(wishlist.map((id, i) => [id, i]));
        list.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
        setProducts(list);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authReady, wishlistLoaded, idsKey, dataVersion]);

  if (!authReady) return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 180 }} /></div>;

  if (!user) {
    return (
      <div className="container page-pad">
        <div className="page-head"><span className="eyebrow">Saved for later</span><h1>Your wishlist</h1></div>
        <EmptyState
          icon={<Heart size={30} />}
          title="Sign in to see your wishlist"
          text="Tap the heart on any product to save it before it sells out."
          action={<button type="button" className="btn btn-primary" onClick={() => openAuth('login', '/wishlist')}>Sign in <ArrowRight size={16} /></button>}
        />
      </div>
    );
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Saved for later</span>
        <h1>Your wishlist</h1>
        <p>{wishlist.length ? `${wishlist.length} ${wishlist.length === 1 ? 'item' : 'items'} you have your eye on.` : 'Tap the heart on any product to keep it here.'}</p>
      </div>
      {loading || !wishlistLoaded ? (
        <ProductGridSkeleton count={4} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Heart size={30} />}
          title="Nothing saved yet"
          text="When something catches your eye, tap the heart so you do not lose it."
          action={<AppLink href="/search" className="btn btn-primary">Shop now <ArrowRight size={16} /></AppLink>}
        />
      ) : (
        <div className="product-grid">
          {products.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 60} />)}
        </div>
      )}
    </div>
  );
}

export function VouchersPage() {
  const { user, navigate, toast } = useStore();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/vouchers', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setVouchers(data.vouchers || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function voucherValue(v: Voucher) {
    const main = v.type === 'percent' ? `${v.value}% off` : `₦${v.value.toLocaleString('en-NG')} off`;
    return main;
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">A little extra off</span>
        <h1>Vouchers</h1>
        <p>Copy a code and apply it in the voucher box at checkout. One voucher per order.</p>
      </div>

      {loading ? (
        <div className="voucher-grid">{[0, 1, 2].map((i) => <div key={i} className="sk sk-line" style={{ height: 190, borderRadius: 22 }} />)}</div>
      ) : vouchers.length === 0 ? (
        <EmptyState icon={<Ticket size={30} />} title="No vouchers available right now" text="Check back soon. New codes appear here as soon as they are released." action={<AppLink href="/search" className="btn btn-primary">Keep shopping</AppLink>} />
      ) : (
        <div className="voucher-grid">
          {vouchers.map((v, i) => (
            <article className="voucher-card" key={v.id} data-reveal style={{ ['--d' as string]: `${i * 70}ms` }}>
              <div className="voucher-top">
                <span className="voucher-icon"><Ticket size={22} /></span>
                <div>
                  <span className="eyebrow">Omniseller voucher</span>
                  <h2>{voucherValue(v)}</h2>
                </div>
              </div>
              <p className="voucher-desc">{v.description || `Use ${v.code} at checkout.`}</p>
              <ul className="voucher-terms">
                <li><Check size={14} /> {v.min_spend > 0 ? `Minimum spend ₦${v.min_spend.toLocaleString('en-NG')}` : 'No minimum spend'}</li>
                {v.type === 'percent' && v.max_discount ? <li><Check size={14} /> Up to ₦{v.max_discount.toLocaleString('en-NG')} off</li> : null}
                {v.expires_at ? <li><Check size={14} /> Expires {formatDate(v.expires_at)}</li> : null}
              </ul>
              <div className="voucher-code-row">
                <span className="voucher-code">{v.code}</span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(v.code).then(() => toast(`${v.code} copied.`)).catch(() => toast('Copy the code above.', 'error'));
                  }}
                >
                  <Copy size={15} /> Copy
                </button>
              </div>
              <button type="button" className="btn btn-primary btn-block" onClick={() => navigate(user ? '/checkout' : '/cart')}>
                {user ? 'Use at checkout' : 'Add items, then apply'} <ArrowRight size={16} />
              </button>
            </article>
          ))}
        </div>
      )}

      <div className="voucher-how" data-reveal>
        <h2>How to use a voucher</h2>
        <div className="voucher-steps">
          <div><span>1</span><strong>Fill your cart</strong><p>Pick items that meet the minimum spend.</p></div>
          <div><span>2</span><strong>Enter the code</strong><p>Add it in the voucher box on the checkout page.</p></div>
          <div><span>3</span><strong>See the new total</strong><p>The discount comes off before you pay.</p></div>
        </div>
      </div>
    </div>
  );
}

type PendingItem = {
  id: number;
  order_id: number;
  order_ref: string;
  title: string;
  price: number;
  qty: number;
  size: string | null;
  color: string | null;
  image: string | null;
  collected_at: string;
  product_slug: string;
  product_title: string;
  product_images: string[];
};

export type ReviewTarget = { productId?: number; orderItemId?: number; productTitle: string; productSlug: string };

export function ReviewForm({ target, onDone }: { target: ReviewTarget; onDone: (result: { title: string; slug: string }) => void }) {
  const { toast, bump } = useStore();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ratingWords = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  const shown = hover || rating;

  async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setError('');
    setUploading(true);
    try {
      const room = 3 - photos.length;
      const chosen = files.slice(0, room);
      if (files.length > room) toast('You can add up to 3 photos.', 'error');
      const uploaded: string[] = [];
      for (const file of chosen) {
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
          setError('Use a JPG, PNG, WebP or GIF image.');
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          setError('Each photo must be 5MB or less.');
          continue;
        }
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || 'We could not upload that photo.');
          continue;
        }
        uploaded.push(data.url);
      }
      if (uploaded.length) setPhotos((p) => [...p, ...uploaded].slice(0, 3));
    } catch {
      setError('We could not upload those photos. Check your connection and try again.');
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!rating) {
      setError('Choose a rating first.');
      return;
    }
    if (body.trim().length < 10) {
      setError('Write at least 10 characters so your review is useful.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target.orderItemId ? { order_item_id: target.orderItemId, rating, body: body.trim(), photos } : { product_id: target.productId, rating, body: body.trim(), photos }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not save your review.');
        return;
      }
      toast('Your review is live.');
      bump();
      onDone({ title: target.productTitle, slug: target.productSlug });
    } catch {
      setError('We could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <div className="review-rate-row">
        <span>Your rating</span>
        <div className="rate-picker" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onMouseEnter={() => setHover(n)}
              onClick={() => setRating(n)}
              aria-label={`Rate ${n} out of 5`}
              aria-pressed={rating === n}
              className={rating === n ? 'on' : ''}
            >
              {n}
            </button>
          ))}
          <em>{shown ? ratingWords[shown] : 'Tap to rate'}</em>
        </div>
      </div>

      <label className="field">
        <span>Your review</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          maxLength={1500}
          placeholder="What did you like? How did it fit, feel or work for you? Details help the next shopper."
        />
        <small className="char-count">{body.length}/1500</small>
      </label>

      <div className="review-photo-row">
        {photos.map((src) => (
          <span key={src} className="review-photo-preview">
            <img src={src} alt="Review photo preview" />
            <button type="button" onClick={() => setPhotos((p) => p.filter((x) => x !== src))} aria-label="Remove photo"><X size={13} /></button>
          </span>
        ))}
        {photos.length < 3 && (
          <label className={`photo-add${uploading ? ' busy' : ''}`}>
            {uploading ? <Spinner size={18} /> : <ImagePlus size={20} />}
            <span>{uploading ? 'Uploading…' : 'Add photo'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={addPhotos} disabled={uploading} />
          </label>
        )}
        <small>Optional · up to 3 photos</small>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      <button type="submit" className="btn btn-primary" disabled={busy || uploading || !rating || body.trim().length < 10}>
        {busy ? <Spinner size={16} /> : <MessageSquareText size={16} />} {busy ? 'Posting review…' : 'Post review'}
      </button>
    </form>
  );
}

export function PendingReviewsPage() {
  const { user, authReady, openAuth, dataVersion, bump } = useStore();
  const [items, setItems] = useState<PendingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [justDone, setJustDone] = useState<{ title: string; slug: string } | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch('/api/reviews/pending', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setItems(data.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authReady, dataVersion]);

  if (!authReady) return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 180 }} /></div>;

  if (!user) {
    return (
      <div className="container page-pad">
        <div className="page-head"><span className="eyebrow">Share your experience</span><h1>Pending reviews</h1></div>
        <EmptyState
          icon={<MessageSquareText size={30} />}
          title="Sign in to review your items"
          text="Only customers who collected an item can review it. Sign in to see what is waiting."
          action={<button type="button" className="btn btn-primary" onClick={() => openAuth('login', '/reviews')}>Sign in <ArrowRight size={16} /></button>}
        />
      </div>
    );
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Share your experience</span>
        <h1>Pending reviews</h1>
        <p>You can review an item after you confirm that you collected it. Your review goes live on the product page straight away.</p>
      </div>

      {justDone && (
        <div style={{ marginBottom: 18 }}>
          <Alert tone="ok">
            Your review of “{justDone.title}” is live. <AppLink href={`/product/${justDone.slug}`} className="inline-link">View the product page</AppLink>.
          </Alert>
        </div>
      )}

      {loading ? (
        <div className="orders-list"><div className="sk sk-line" style={{ height: 280 }} /><div className="sk sk-line" style={{ height: 280 }} /></div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText size={30} />}
          title="Nothing to review right now"
          text="Once you collect an order, its items appear here so you can rate them and add photos."
          action={<AppLink href="/orders" className="btn btn-primary">Go to your orders <ArrowRight size={16} /></AppLink>}
        />
      ) : (
        <div className="pending-list">
          {items.map((item, idx) => (
            <article className="pending-card" key={item.id} data-reveal style={{ ['--d' as string]: `${idx * 50}ms` }}>
              <div className="pending-head">
                <span className="pending-thumb"><ProductImage src={item.product_images?.[0] || item.image} alt={item.product_title} /></span>
                <div className="pending-info">
                  <span className="eyebrow">Collected {formatDate(item.collected_at)} · {item.order_ref}</span>
                  <h2>{item.product_title}</h2>
                  <p>{[item.size ? `Size ${item.size}` : '', item.color || '', `Qty ${item.qty}`].filter(Boolean).join(' · ')}</p>
                  <AppLink href={`/product/${item.product_slug}`} className="inline-link">View product</AppLink>
                </div>
              </div>
              <ReviewForm
                target={{ orderItemId: item.id, productTitle: item.product_title, productSlug: item.product_slug }}
                onDone={(result) => {
                  setItems((prev) => prev.filter((x) => x.id !== item.id));
                  setJustDone(result);
                  bump();
                }}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function HelpPage() {
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const { config } = useStore();

  useEffect(() => {
    fetch('/api/pickup-points', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => setPoints(data.points || []))
      .catch(() => {});
  }, []);

  const faqs: { q: string; a: string }[] = useMemo(() => [
    { q: 'How do I place an order?', a: 'Browse or search for an item, choose any size or colour, and add it to your cart. Then tap Go to checkout, choose a pickup point and pay. Sign in is required during checkout. Popular items sell fast, so do not wait too long.' },
    { q: 'Why does an item say “Sold out”?', a: 'It means the item has no stock left for now. You can save it to your wishlist and check again later.' },
    { q: 'How do payments work?', a: config.paystackEnabled ? 'Payments are handled by Paystack. You can pay by card, bank transfer or USSD on their secure page. Your order is confirmed after Paystack tells us the payment went through.' : 'Paystack is not connected to this copy yet, so checkout currently uses a clearly marked test payment. No real money is charged. Once PAYSTACK_SECRET_KEY is added, live Paystack payments switch on automatically.' },
    { q: 'When will my order be ready?', a: 'We update your order in three steps: Placed, Confirmed and Ready for pickup. Follow it under Orders. When it is ready, the status changes and your collection code appears on the order page.' },
    { q: 'How do I collect my order?', a: 'Go to the pickup point you chose during opening hours. Show your 6-digit order code to the pickup staff, collect your item, then enter the same code under Orders to confirm collection. Confirming collection unlocks reviews for the items you received.' },
    { q: 'What are the pickup hours?', a: 'Both pickup points are open Monday to Friday, 10:00 AM to 6:00 PM, and Saturday, 10:00 AM to 4:00 PM. They are closed on Sunday. If hours change, the checkout page shows the latest times.' },
    { q: 'Can I cancel or get a refund?', a: 'Contact support with your order reference as soon as possible. If an order has not been collected, admin can cancel it and release the stock. Refunds for paid orders are recorded on the order and processed back through Paystack.' },
    { q: 'How do reviews work?', a: 'Sign in, open any product page and click “Write a review”. You can give a rating from 1 to 5, write a review and add up to 3 photos. You can also review items from a collected order on the Pending reviews page.' },
    { q: 'Can I search by store?', a: 'Yes. Use the Store filter on the search page, or tap a store name on any product. You can copy the store link and share it. Buyers stay on Omniseller.' },
    { q: 'How do I sell on Omniseller?', a: 'Open the “Sell on Omniseller” page and apply with your one Omniseller account. Phase 1 collects your full name, phone, NIN, ID photo, selfie and OPay or PalmPay details. Phase 2 collects your store name, city and address. An admin approves or rejects your application. After approval, add your goods with photos, price, the exact stock you have, and variants. New listings go live only after an admin approves them.' },
    { q: 'How do I use a voucher?', a: 'Open the Vouchers page, copy a code, and paste it into the voucher box on the checkout page. Tap Apply to see the discount before you pay. Only one voucher can be used per order.' },
  ], [config.paystackEnabled]);

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">We are here to help</span>
        <h1>Help &amp; support</h1>
        <p>Quick answers about ordering, pickup, payments and reviews.</p>
      </div>

      <div className="help-layout">
        <div className="help-main">
          <section className="help-card" data-reveal>
            <h2><CircleHelp size={20} /> Common questions</h2>
            <div className="faq-list">
              {faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <aside className="help-side">
          <section className="help-card pickup-help" data-reveal>
            <h2><MapPin size={20} /> Pickup points</h2>
            {points.length === 0 ? <p className="muted">Loading pickup points…</p> : points.map((p) => (
              <div key={p.id} className="help-pickup">
                <strong>{p.name}</strong>
                <p>{p.address}</p>
                <span><Clock size={14} /> {pickupHours(p)}</span>
              </div>
            ))}
            <p className="summary-help">Closed on Sunday. Wait for “Ready for pickup” before you travel.</p>
          </section>

          <section className="help-card contact-help" data-reveal>
            <h2><Mail size={20} /> Contact support</h2>
            <p>Include your order reference so we can help faster.</p>
            <a href="mailto:support@omniseller.ng" className="btn btn-dark btn-block"><Mail size={16} /> support@omniseller.ng</a>
            <p className="summary-help">We reply within one working day. For urgent pickup issues, contact 08100000000.</p>
            <a href="https://wa.me/2348100000000" target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-block">Chat on WhatsApp: 08100000000</a>
          </section>

          <section className="help-card" data-reveal>
            <h2><ShieldCheck size={20} /> Quick links</h2>
            <div className="help-links">
              <AppLink href="/orders">Track my order <ArrowRight size={15} /></AppLink>
              <AppLink href="/reviews">Review a pickup <ArrowRight size={15} /></AppLink>
              <AppLink href="/vouchers">See vouchers <ArrowRight size={15} /></AppLink>
              <AppLink href="/vendor">Sell on Omniseller <ArrowRight size={15} /></AppLink>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { user, authReady, query, navigate, refreshUser, toast, bump } = useStore();
  const [mode, setMode] = useState<'login' | 'signup'>(query.get('mode') === 'signup' ? 'signup' : 'login');

  const rawNext = query.get('next') || '/';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\') ? rawNext : '/';
  const err = query.get('error');

  const errorText =
    err === 'account_inactive'
      ? 'This account is not active. Please contact support.'
      : '';

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 320 }} /></div>;
  }

  if (user) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<UserRound size={30} />}
          title={`You are signed in as ${user.name}`}
          text={`Signed in with ${user.email}.`}
          action={
            <div className="inline-actions">
              <AppLink href={user.role === 'admin' ? '/admin' : user.vendor_status === 'approved' ? '/vendor' : '/account'} className="btn btn-primary">View my Dashboard</AppLink>
              <AppLink href="/" className="btn btn-outline">Shop now</AppLink>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page-pad">
      <div className="login-layout">
        <div className="login-card" data-reveal>
          <div className="login-badge"><Lock size={15} /> Secure sign-in</div>
          {errorText && <Alert tone="error">{errorText}</Alert>}
          <AuthForm
            mode={mode}
            onModeChange={setMode}
            next={next}
            onSuccess={async (u) => {
              await refreshUser();
              bump();
              const target = next !== '/' ? next : u.role === 'admin' ? '/admin' : u.vendor_status === 'approved' ? '/vendor' : '/';
              toast(u.role === 'admin' ? 'Signed in to the dashboard.' : 'Signed in. Continue where you stopped.');
              navigate(target);
            }}
          />
        </div>
        <aside className="login-side" data-reveal>
          <span className="eyebrow light">Why sign in?</span>
          <h2>One account. Shop, sell and track.</h2>
          <ul>
            <li><span><Package size={19} /></span><div><strong>Track every order</strong><p>See when it is confirmed, ready for pickup and collected.</p></div></li>
            <li><span><Heart size={19} /></span><div><strong>Keep a wishlist</strong><p>Save the things you love before they sell out.</p></div></li>
            <li><span><MessageSquareText size={19} /></span><div><strong>Review what you collect</strong><p>Help the next shopper with honest ratings, words and photos.</p></div></li>
            <li><span><Ticket size={19} /></span><div><strong>Use vouchers</strong><p>See available codes and apply them at checkout.</p></div></li>
          </ul>
          <p className="login-note">Sign in is required during checkout. You can browse and fill your cart first. Your one account also holds your vendor room if you sell.</p>
        </aside>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { query } = useStore();
  const [email, setEmail] = useState(query.get('email') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(true);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not start the reset. Please try again.');
        return;
      }
      setEmailConfigured(data.emailConfigured !== false);
      setDone(true);
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-pad">
      <div className="login-layout">
        <div className="login-card" data-reveal>
          <div className="login-badge"><Lock size={15} /> Password reset</div>
          {done ? (
            <div className="auth-form">
              <div className="auth-head">
                <h2>Check your email</h2>
                <p>If an account exists for {email.trim()}, we sent a link to choose a new password. The link works once and expires in 30 minutes.</p>
              </div>
              {!emailConfigured && (
                <Alert tone="info">
                  Email delivery is not set up yet on this site. To reset your password now, contact <a href="mailto:support@omniseller.ng">support@omniseller.ng</a> from the email on your account.
                </Alert>
              )}
              <AppLink href="/login" className="btn btn-primary btn-block">Back to sign in</AppLink>
              <p className="auth-switch">
                Wrong email?{' '}
                <button type="button" className="link-btn" onClick={() => { setDone(false); setError(''); }}>Try again</button>
              </p>
            </div>
          ) : (
            <div className="auth-form">
              <div className="auth-head">
                <h2>Forgot your password?</h2>
                <p>Enter the email on your Omniseller account. We will send you a link to choose a new password.</p>
              </div>
              {error && <Alert tone="error">{error}</Alert>}
              <form onSubmit={submit} className="form-stack" noValidate>
                <label className="field">
                  <span>Email address</span>
                  <div className="input-icon">
                    <Mail size={17} />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
                  </div>
                </label>
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                  {busy ? <Spinner /> : null}
                  {busy ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
              <p className="auth-switch">
                Remembered it? <AppLink href="/login" className="link-btn">Sign in</AppLink>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { query } = useStore();
  const token = query.get('token') || '';
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setChecking(false);
      return;
    }
    fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setValid(Boolean(data.valid));
      })
      .catch(() => {
        if (!cancelled) setValid(false);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Your new password must have at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not reset your password. Please try again.');
        if (res.status === 400) setValid(false);
        return;
      }
      setDone(true);
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-pad">
      <div className="login-layout">
        <div className="login-card" data-reveal>
          <div className="login-badge"><Lock size={15} /> Password reset</div>
          {checking ? (
            <div className="auth-form" aria-busy="true">
              <div className="auth-head">
                <h2>Checking your link…</h2>
                <p>One moment while we check this reset link.</p>
              </div>
              <Spinner />
            </div>
          ) : done ? (
            <div className="auth-form">
              <div className="auth-head">
                <h2>Your password is changed</h2>
                <p>You can now sign in with your new password. For safety, other devices are signed out.</p>
              </div>
              <AppLink href="/login" className="btn btn-primary btn-block">Sign in</AppLink>
            </div>
          ) : !valid ? (
            <div className="auth-form">
              <div className="auth-head">
                <h2>This link is no longer valid</h2>
                <p>The link may have expired or was already used. Ask for a new one.</p>
              </div>
              <AppLink href="/forgot-password" className="btn btn-primary btn-block">Send a new link</AppLink>
            </div>
          ) : (
            <div className="auth-form">
              <div className="auth-head">
                <h2>Choose a new password</h2>
                <p>Use at least 8 characters. You sign in with your email and password.</p>
              </div>
              {error && <Alert tone="error">{error}</Alert>}
              <form onSubmit={submit} className="form-stack" noValidate>
                <label className="field">
                  <span>New password</span>
                  <div className="input-icon">
                    <Lock size={17} />
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" required minLength={8} />
                  </div>
                </label>
                <label className="field">
                  <span>Confirm new password</span>
                  <div className="input-icon">
                    <Lock size={17} />
                    <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Type it again" required minLength={8} />
                  </div>
                </label>
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                  {busy ? <Spinner /> : null}
                  {busy ? 'Saving…' : 'Save new password'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
