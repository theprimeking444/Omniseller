'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, Copy, CreditCard, MapPin, ShieldCheck, Store, Ticket, TimerReset,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { AppLink, CategoryIcon, ProductCard, ProductGridSkeleton } from '../ui';
import { getTheme } from '@/lib/themes';
import { discountPercent, naira } from '@/lib/format';
import type { Banner, Product, Voucher } from '@/lib/types';

function useCountdown() {
  const target = useRef(Date.now() + 6 * 3600 * 1000 + 42 * 60 * 1000 + 18 * 1000);
  const [left, setLeft] = useState(target.current - Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setLeft(Math.max(0, target.current - Date.now())), 1000);
    return () => window.clearInterval(t);
  }, []);
  const total = Math.max(0, Math.floor(left / 1000));
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return { hours, mins, secs };
}

function voucherLabel(v: Voucher): string {
  return v.type === 'percent' ? `${v.value}% OFF` : `${naira(v.value)} OFF`;
}

export default function HomePage() {
  const { categories, theme, dataVersion, toast } = useStore();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [flash, setFlash] = useState<Product[]>([]);
  const [top, setTop] = useState<Product[]>([]);
  const [fresh, setFresh] = useState<Product[]>([]);
  const [all, setAll] = useState<Product[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [shown, setShown] = useState(12);
  const [copied, setCopied] = useState('');
  const countdown = useCountdown();
  const themeInfo = getTheme(theme);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSlide(0);
    Promise.all([
      fetch(`/api/banners?theme=${encodeURIComponent(theme)}`, { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/products?flash=1&limit=8', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/products?top=1&limit=8', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/products?new=1&limit=8', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/products?limit=24&sort=popular', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/vouchers', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([b, f, t, n, m, v]) => {
        if (cancelled) return;
        setBanners(b.banners || []);
        setFlash(f.products || []);
        setTop(t.products || []);
        setFresh(n.products || []);
        setAll(m.products || []);
        setVouchers(Array.isArray(v.vouchers) ? v.vouchers : []);
      })
      .catch(() => {
        /* sections stay empty if a request fails */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [theme, dataVersion]);

  const slides: Banner[] = useMemo(() => {
    if (banners.length) return banners;
    return [
      {
        id: 0,
        eyebrow: themeInfo.name,
        title: themeInfo.greeting,
        subtitle: 'Shop beauty, fashion, fragrance and more, then pick up at UNIPORT or CHOBA.',
        cta_label: 'Start shopping',
        cta_link: '/search',
        theme,
        tone: theme === 'blackfriday' ? 'black' : 'cream',
        active: 1,
        sort: 0,
      },
    ];
  }, [banners, theme, themeInfo]);

  useEffect(() => {
    if (slides.length < 2) return;
    const t = window.setInterval(() => {
      if (!reduced.current) setSlide((s) => (s + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(t);
  }, [slides.length]);

  const active = slides[Math.min(slide, slides.length - 1)] || slides[0];
  const topPct = useMemo(
    () => top.reduce((best, p) => Math.max(best, discountPercent(p.price, p.compare_at_price)), 0),
    [top],
  );

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied((c) => (c === code ? '' : c)), 1800);
      toast(`Code ${code} copied. Use it at checkout.`);
    } catch {
      toast(`Copy this code: ${code}`);
    }
  }

  return (
    <div className="home">
      <section className="hero-wrap">
        <div className="container">
          <div className={`hero tone-${active.tone}`}>
            <div className="hero-copy" key={active.id}>
              <span className="hero-eyebrow">{active.eyebrow || themeInfo.name}</span>
              <h1>{active.title}</h1>
              <p>{active.subtitle}</p>
              <div className="hero-actions">
                <AppLink href={active.cta_link} className="btn btn-primary">
                  {active.cta_label || 'Shop now'} <ArrowRight size={16} />
                </AppLink>
                <AppLink href="/categories" className="btn btn-ghost">Browse categories</AppLink>
              </div>
            </div>
          </div>
          {slides.length > 1 && (
            <div className="hero-controls">
              <button type="button" onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)} aria-label="Previous banner">
                <ChevronLeft size={17} />
              </button>
              <div className="hero-dots">
                {slides.map((b, i) => (
                  <button key={b.id} type="button" className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Show banner ${i + 1}`} />
                ))}
              </div>
              <button type="button" onClick={() => setSlide((s) => (s + 1) % slides.length)} aria-label="Next banner">
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container section sec-cats">
          <div className="cat-card">
            <div className="cat-card-head">
              <h2>Shop by category</h2>
              <AppLink href="/categories" className="cat-more">See all <ChevronRight size={14} /></AppLink>
            </div>
            <div className="cat-row cat-row-j">
              {categories.map((c) => (
                <AppLink key={c.id} href={`/category/${c.slug}`} className="cat-pill">
                  <span className="cat-circle"><CategoryIcon name={c.icon} size={25} /></span>
                  <span className="cat-name">{c.name}</span>
                </AppLink>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container promo-tiles">
        <AppLink href="/search?max=5000" className="promo-tile promo-a">
          <span className="promo-eyebrow">Budget finds</span>
          <strong>Under ₦5,000</strong>
          <span className="promo-sub">Small prices, good picks</span>
          <span className="promo-cta">Shop now <ArrowRight size={14} /></span>
        </AppLink>
        <AppLink href="/vouchers" className="promo-tile promo-b">
          <span className="promo-eyebrow">Coupons</span>
          <strong>Save with a code</strong>
          <span className="promo-sub">Copy a voucher before checkout</span>
          <span className="promo-cta">See vouchers <ArrowRight size={14} /></span>
        </AppLink>
      </section>

      {(loading || flash.length > 0) && (
        <section className="container section">
          <div className="flash-shell">
            <div className="flash-head">
              <div className="flash-title">
                <h2>Flash Sales</h2>
                <span className="eyebrow light"><TimerReset size={13} /> Limited time</span>
              </div>
              <div className="countdown" aria-label="Time left in this flash sale">
                <div><strong>{String(countdown.hours).padStart(2, '0')}</strong><span>Hrs</span></div>
                <em>:</em>
                <div><strong>{String(countdown.mins).padStart(2, '0')}</strong><span>Min</span></div>
                <em>:</em>
                <div><strong>{String(countdown.secs).padStart(2, '0')}</strong><span>Sec</span></div>
              </div>
              <AppLink href="/search?flash=1" className="flash-go" ariaLabel="See all flash deals">
                <ArrowRight size={17} />
              </AppLink>
            </div>
            <div className="flash-body">
              {loading ? <ProductGridSkeleton count={4} /> : (
                <div className="product-grid product-rail">
                  {flash.map((p, i) => <ProductCard key={p.id} product={p} delay={i * 40} />)}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {(loading || top.length > 0) && (
        <section className="container section">
          <div className="j-block j-dark">
            <div className="j-head">
              <div>
                <h2>Top Sellers</h2>
                <p>{topPct > 0 ? `Up to ${topPct}% off` : 'Most loved picks'}</p>
              </div>
              <AppLink href="/search?sort=popular" className="j-go" ariaLabel="See all top sellers">
                <ArrowRight size={18} />
              </AppLink>
            </div>
            {loading ? <ProductGridSkeleton count={4} /> : (
              <div className="product-grid product-rail">
                {top.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {(loading || fresh.length > 0) && (
        <section className="container section">
          <div className="j-block j-orange">
            <div className="j-head">
              <div>
                <h2>New Arrivals</h2>
                <p>Fresh finds, added this week</p>
              </div>
              <AppLink href="/search?sort=newest" className="j-go" ariaLabel="See all new arrivals">
                <ArrowRight size={18} />
              </AppLink>
            </div>
            {loading ? <ProductGridSkeleton count={4} /> : (
              <div className="product-grid product-rail">
                {fresh.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {vouchers.length > 0 && (
        <section className="container section">
          <div className="section-head" data-reveal>
            <div><h2>Coupons for you</h2></div>
            <AppLink href="/vouchers" className="text-link">All vouchers <ArrowRight size={16} /></AppLink>
          </div>
          <div className="coupon-rail">
            {vouchers.slice(0, 6).map((v) => (
              <div className="coupon" key={v.id}>
                <div className="coupon-top"><Ticket size={16} /> <strong>{voucherLabel(v)}</strong></div>
                <p>{v.description || `On orders from ${naira(v.min_spend)}`}</p>
                <div className="coupon-code">
                  <code>{v.code}</code>
                  <button type="button" className="coupon-copy" onClick={() => copyCode(v.code)} aria-label={`Copy code ${v.code}`}>
                    {copied === v.code ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(loading || all.length > 0) && (
        <section className="container section">
          <div className="section-head" data-reveal>
            <div><h2>More to love</h2></div>
            <AppLink href="/search" className="text-link">See all <ArrowRight size={16} /></AppLink>
          </div>
          {loading ? <ProductGridSkeleton count={6} /> : (
            <>
              <div className="product-grid more-grid">
                {all.slice(0, shown).map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 2) * 40} />)}
              </div>
              {shown < all.length && (
                <div className="more-wrap">
                  <button type="button" className="btn btn-outline more-btn" onClick={() => setShown((s) => Math.min(s + 12, all.length))}>
                    Show more products
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section className="container section trust-strip">
        <div className="trust-item"><span><MapPin size={18} /></span><div><strong>Pickup near campus</strong><small>UNIPORT and CHOBA points</small></div></div>
        <div className="trust-item"><span><CreditCard size={18} /></span><div><strong>Pay online safely</strong><small>Powered by Paystack</small></div></div>
        <div className="trust-item"><span><ShieldCheck size={18} /></span><div><strong>Verified reviews</strong><small>Only after collected pickups</small></div></div>
        <div className="trust-item"><span><Store size={18} /></span><div><strong>Local sellers welcome</strong><small>Every listing is approved</small></div></div>
      </section>

      <section className="container section">
        <div className="vendor-band">
          <div className="vendor-band-copy">
            <h2>Have something good to sell?</h2>
            <p>Open a vendor account, add your goods with photos, prices and variants, and see your orders in one place. Every new listing is checked by our team before it goes live.</p>
            <AppLink href="/vendor" className="btn btn-light">Open a vendor account <ArrowRight size={16} /></AppLink>
          </div>
        </div>
      </section>
    </div>
  );
}
