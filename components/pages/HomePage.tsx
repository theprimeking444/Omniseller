'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ChevronLeft, ChevronRight, CreditCard, MapPin, ShieldCheck, Store, TimerReset,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { AppLink, CategoryIcon, ProductCard, ProductGridSkeleton, SectionHead } from '../ui';
import { getTheme } from '@/lib/themes';
import type { Banner, Product } from '@/lib/types';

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

export default function HomePage() {
  const { categories, theme, dataVersion } = useStore();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [flash, setFlash] = useState<Product[]>([]);
  const [top, setTop] = useState<Product[]>([]);
  const [fresh, setFresh] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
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
    ])
      .then(([b, f, t, n]) => {
        if (cancelled) return;
        setBanners(b.banners || []);
        setFlash(f.products || []);
        setTop(t.products || []);
        setFresh(n.products || []);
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

      <section className="container trust-strip">
        <div className="trust-item"><span><MapPin size={18} /></span><div><strong>Pickup near campus</strong><small>UNIPORT and CHOBA points</small></div></div>
        <div className="trust-item"><span><CreditCard size={18} /></span><div><strong>Pay online safely</strong><small>Powered by Paystack</small></div></div>
        <div className="trust-item"><span><ShieldCheck size={18} /></span><div><strong>Verified reviews</strong><small>Only after collected pickups</small></div></div>
        <div className="trust-item"><span><Store size={18} /></span><div><strong>Local sellers welcome</strong><small>Every listing is approved</small></div></div>
      </section>

      <section className="container section">
        <SectionHead title="Shop by category" href="/categories" linkLabel="See all" />
        <div className="cat-row">
          {categories.map((c) => (
            <AppLink key={c.id} href={`/category/${c.slug}`} className="cat-pill">
              <span className="cat-circle"><CategoryIcon name={c.icon} size={24} /></span>
              <span className="cat-name">{c.name}</span>
            </AppLink>
          ))}
        </div>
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

      <section className="container section">
        <SectionHead title="Top Sellers" href="/search?sort=popular" linkLabel="See all" />
        {loading ? <ProductGridSkeleton count={4} /> : (
          <div className="product-grid product-rail">
            {top.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
          </div>
        )}
      </section>

      <section className="container section">
        <SectionHead title="New Arrivals" href="/search?sort=newest" linkLabel="See all" />
        {loading ? <ProductGridSkeleton count={4} /> : (
          <div className="product-grid product-rail">
            {fresh.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 4) * 40} />)}
          </div>
        )}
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
