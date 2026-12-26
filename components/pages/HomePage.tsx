'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, Copy, CreditCard, MapPin, ShieldCheck, Store, Ticket, Zap,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { AppLink, CategoryIcon, ProductCard, ProductGridSkeleton } from '../ui';
import { getTheme } from '@/lib/themes';
import { discountPercent, naira } from '@/lib/format';
import type { Banner, Product, Voucher } from '@/lib/types';

function useCountdown() {
  const target = useRef(Date.now() + 2 * 3600 * 1000 + 14 * 60 * 1000 + 38 * 1000);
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
        subtitle: 'The biggest Marketplace in Portharcourt City. Popular goods sell out fast.',
        cta_label: 'Shop now',
        cta_link: '/search',
        theme,
        tone: 'orange',
        active: 1,
        sort: 0,
      },
    ];
  }, [banners, theme, themeInfo]);

  useEffect(() => {
    if (slides.length < 2) return;
    const t = window.setInterval(() => {
      if (!reduced.current) setSlide((s) => (s + 1) % slides.length);
    }, 2500);
    return () => window.clearInterval(t);
  }, [slides.length]);

  const active = slides[Math.min(slide, slides.length - 1)] || slides[0];
  const heroArt = flash[0]?.images?.[0] || top[0]?.images?.[0] || all[0]?.images?.[0] || '';
  const topPct = useMemo(
    () => top.reduce((best, p) => Math.max(best, discountPercent(p.price, p.compare_at_price)), 0),
    [top],
  );
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad2(countdown.hours)}:${pad2(countdown.mins)}:${pad2(countdown.secs)}`;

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
      <section className="home-hero-wrap">
        <div className="container">
          <div className="home-hero">
            {heroArt && <img className="home-hero-art" src={heroArt} alt="" aria-hidden="true" />}
            <div className="home-hero-copy" key={active.id}>
              <span className="home-hero-badge">{active.eyebrow || themeInfo.name}</span>
              <h1>{active.title}</h1>
              <p>{active.subtitle}</p>
              <AppLink href={active.cta_link || '/search'} className="home-hero-cta">
                {active.cta_label || 'Shop now'} <ArrowRight size={16} />
              </AppLink>
            </div>
          </div>
          {slides.length > 1 && (
            <div className="home-hero-controls">
              <button type="button" onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)} aria-label="Previous banner">
                <ChevronLeft size={16} />
              </button>
              <div className="home-hero-dots">
                {slides.map((b, i) => (
                  <button key={b.id} type="button" className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Show banner ${i + 1}`} />
                ))}
              </div>
              <button type="button" onClick={() => setSlide((s) => (s + 1) % slides.length)} aria-label="Next banner">
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container sec-cats home-cats">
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

      {(loading || flash.length > 0) && (
        <section className="container home-section">
          <div className="hs-head">
            <div className="hs-title">
              <Zap size={21} />
              <h2>Flash Deals</h2>
              <span className="hs-countdown" aria-label="Time left in this flash sale">{clock}</span>
            </div>
            <AppLink href="/search?flash=1" className="hs-more">See all</AppLink>
          </div>
          {loading ? <ProductGridSkeleton count={4} /> : (
            <div className="product-grid product-rail">
              {flash.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
            </div>
          )}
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

      {(loading || top.length > 0) && (
        <section className="container home-section">
          <div className="hs-head">
            <div className="hs-title">
              <h2>Top Sellers</h2>
              {topPct > 0 && <span className="hs-sub">Up to {topPct}% off</span>}
            </div>
            <AppLink href="/search?sort=popular" className="hs-more">See all</AppLink>
          </div>
          {loading ? <ProductGridSkeleton count={4} /> : (
            <div className="product-grid home-grid">
              {top.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
            </div>
          )}
        </section>
      )}

      {(loading || fresh.length > 0) && (
        <section className="container home-section">
          <div className="hs-head">
            <div className="hs-title">
              <h2>New Arrivals</h2>
              <span className="hs-sub">Fresh finds, added this week</span>
            </div>
            <AppLink href="/search?sort=newest" className="hs-more">See all</AppLink>
          </div>
          {loading ? <ProductGridSkeleton count={4} /> : (
            <div className="product-grid home-grid">
              {fresh.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
            </div>
          )}
        </section>
      )}

      {vouchers.length > 0 && (
        <section className="container home-section">
          <div className="hs-head">
            <div className="hs-title">
              <Ticket size={20} />
              <h2>Coupons for you</h2>
            </div>
            <AppLink href="/vouchers" className="hs-more">All vouchers</AppLink>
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
        <section className="container home-section" id="discovery">
          <div className="hs-head">
            <div className="hs-title">
              <h2>Picked for You</h2>
            </div>
            <AppLink href="/search" className="hs-more">See all</AppLink>
          </div>
          {loading ? <ProductGridSkeleton count={6} /> : (
            <>
              <div className="product-grid home-grid">
                {all.slice(0, shown).map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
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

      <section className="container home-section">
        <div className="vendor-band request-band" data-reveal>
          <div className="vendor-band-copy">
            <h2>Couldn&apos;t find an item you want? Request for it here.</h2>
            <p>Tell us what you are looking for. We will notify you when it is available in the store.</p>
            <AppLink href="/request-item" className="btn btn-light">Request an item <ArrowRight size={16} /></AppLink>
          </div>
        </div>
      </section>

      <section className="container home-section trust-strip">
        <div className="trust-item"><span><MapPin size={18} /></span><div><strong>Pickup in Port Harcourt</strong><small>UNIPORT and CHOBA points, delivery across Port Harcourt</small></div></div>
        <div className="trust-item"><span><CreditCard size={18} /></span><div><strong>Pay online safely</strong><small>Powered by Paystack</small></div></div>
        <div className="trust-item"><span><ShieldCheck size={18} /></span><div><strong>Verified reviews</strong><small>Only after collected pickups</small></div></div>
        <div className="trust-item"><span><Store size={18} /></span><div><strong>Local sellers welcome</strong><small>Every listing is approved</small></div></div>
      </section>

      <section className="container home-section">
        <div className="vendor-band">
          <div className="vendor-band-copy">
            <h2>Turn your goods into money today</h2>
            <AppLink href="/vendor" className="btn btn-light">Apply to sell <ArrowRight size={16} /></AppLink>
          </div>
        </div>
      </section>
    </div>
  );
}
