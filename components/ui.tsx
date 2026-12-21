'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Gem, SprayCan, Flower2, Scissors, Ribbon, Shirt, Footprints, Handbag, Watch, Glasses, ShoppingBag,
  Heart, ShoppingCart, X, ArrowRight, CircleCheck, CircleAlert, Gift, Snowflake, PartyPopper, MapPin,
} from 'lucide-react';
import { useStore } from './StoreContext';
import { discountPercent, naira, statusTone } from '@/lib/format';
import type { Product } from '@/lib/types';

const ICONS: Record<string, React.ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>> = {
  Gem, SprayCan, Flower2, Sparkles: Flower2, Scissors, Ribbon, Shirt, Footprints, Handbag, Watch, Glasses, ShoppingBag,
};

export function CategoryIcon({ name, size = 24 }: { name?: string; size?: number }) {
  const Icon = ICONS[name || ''] || ShoppingBag;
  return <Icon size={size} strokeWidth={1.7} />;
}

export function AppLink({
  href,
  children,
  className,
  onClick,
  ariaLabel,
  title,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  ariaLabel?: string;
  title?: string;
}) {
  const { navigate } = useStore();
  return (
    <a
      href={href}
      className={className}
      aria-label={ariaLabel}
      title={title}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <AppLink href="/" className={`brand-logo${compact ? ' brand-logo-sm' : ''}`} ariaLabel="Omniseller home">
      <img src="/omniseller-logo.png" alt="Omniseller" />
    </AppLink>
  );
}

export function ProductImage({
  src,
  alt,
  className = '',
  icon,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  icon?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div className={`img-fallback ${className}`} role="img" aria-label={alt}>
        <CategoryIcon name={icon} size={42} />
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function AvatarImage({ src, name, size = 36 }: { src?: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'O';
  if (!src || failed) {
    return (
      <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }} aria-hidden="true">
        {letters}
      </span>
    );
  }
  return <img src={src} alt={name} className="avatar avatar-img" style={{ width: size, height: size }} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export function Price({ price, compareAt, className = '' }: { price: number; compareAt?: number | null; className?: string }) {
  const showWas = Boolean(compareAt && compareAt > price);
  const pct = showWas ? discountPercent(price, compareAt as number) : 0;
  return (
    <span className={`price ${className}`}>
      <span className="price-now">{naira(price)}</span>
      {showWas && <span className="price-was">{naira(compareAt)}</span>}
      {showWas && pct > 0 && <span className="price-off">-{pct}%</span>}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`status-pill ${statusTone(status)}`}>{status}</span>;
}

export function ProductCard({ product, delay = 0 }: { product: Product; delay?: number }) {
  const { addToCart, wishlist, toggleWishlist, navigate } = useStore();
  const [adding, setAdding] = useState(false);
  const saved = wishlist.includes(product.id);
  const hasOptions = (product.sizes?.length || 0) > 0 || (product.colors?.length || 0) > 0;
  const href = `/product/${product.slug}`;
  const soldOut = !product.is_sample && product.stock <= 0;

  function quickAdd(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (adding) return;
    setAdding(true);
    addToCart(product, { qty: 1 }, { clientX: e.clientX, clientY: e.clientY });
    window.setTimeout(() => setAdding(false), 450);
  }

  const delayStyle = { '--d': `${Math.min(delay, 320)}ms` } as React.CSSProperties;
  const pct =
    product.compare_at_price && product.compare_at_price > product.price
      ? discountPercent(product.price, product.compare_at_price)
      : 0;

  return (
    <article className={`product-card${product.is_sample ? ' is-sample' : ''}`} data-reveal style={delayStyle}>
      <div className="pc-media">
        <AppLink href={href} className="pc-media-link" ariaLabel={product.title}>
          <ProductImage src={product.images?.[0]} alt={product.title} icon={product.category_icon} />
        </AppLink>
        <div className="pc-badges">
          {pct > 0 ? <span className="tag tag-deal">-{pct}%</span> : null}
          {product.is_sample ? <span className="tag tag-sample">Sample</span> : null}
          {!product.is_sample && product.is_flash ? <span className="tag tag-flash">Flash sale</span> : null}
        </div>
        <button
          type="button"
          className={`pc-heart${saved ? ' is-saved' : ''}`}
          aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={saved}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
        >
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} strokeWidth={1.8} />
        </button>
      </div>
      <div className="pc-body">
        <AppLink href={href} className="pc-title">
          {product.title}
        </AppLink>
        {product.is_sample ? (
          <div className="pc-rating">
            {Number(product.rating || 0).toFixed(1)} · {product.review_count || 0} {product.review_count === 1 ? 'review' : 'reviews'}
          </div>
        ) : (product.review_count || 0) > 0 ? (
          <div className="pc-rating">
            <strong>{Number(product.rating || 0).toFixed(1)}</strong> ({product.review_count})
          </div>
        ) : (
          <div className="pc-rating pc-rating-empty">No reviews yet</div>
        )}
        <div className="pc-foot">
          <Price price={product.price} compareAt={product.compare_at_price} />
        </div>
        {product.is_sample ? (
          <AppLink href={href} className="pc-cta pc-cta-link" ariaLabel={`View ${product.title}`}>
            View item <ArrowRight size={14} />
          </AppLink>
        ) : soldOut ? (
          <span className="pc-cta pc-cta-off">Sold out</span>
        ) : hasOptions ? (
          <button type="button" className="pc-cta pc-cta-alt" onClick={() => navigate(href)} aria-label={`Choose options for ${product.title}`}>
            Choose options
          </button>
        ) : (
          <button type="button" className={`pc-cta${adding ? ' is-adding' : ''}`} onClick={quickAdd} aria-label={`Add ${product.title} to cart`}>
            <ShoppingCart size={15} /> {adding ? 'Added' : 'Add to Cart'}
          </button>
        )}
      </div>
    </article>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div className="product-card skeleton-card" key={i}>
          <div className="sk sk-img" />
          <div className="pc-body">
            <div className="sk sk-line" style={{ width: '38%' }} />
            <div className="sk sk-line" style={{ width: '86%' }} />
            <div className="sk sk-line" style={{ width: '58%' }} />
            <div className="sk sk-line sk-price" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state" data-reveal>
      <div className="empty-icon">{icon || <ShoppingBag size={28} />}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function SectionHead({
  eyebrow,
  title,
  href,
  linkLabel = 'See all',
}: {
  eyebrow?: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="section-head" data-reveal>
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {href && (
        <AppLink href={href} className="text-link">
          {linkLabel} <ArrowRight size={16} />
        </AppLink>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="presentation">
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'ok' | 'info'; children: React.ReactNode }) {
  return (
    <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {tone === 'error' ? <CircleAlert size={17} /> : <CircleCheck size={17} />}
      <span>{children}</span>
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Snow() {
  const flakes = Array.from({ length: 22 }, (_, i) => ({
    left: (i * 37 + 7) % 100,
    delay: -(i % 11) * 1.7,
    duration: 11 + (i % 7) * 2.2,
    size: 5 + (i % 5) * 2.2,
    drift: (i % 2 === 0 ? 1 : -1) * (20 + (i % 4) * 14),
    opacity: 0.35 + (i % 4) * 0.12,
  }));
  return (
    <div className="snow-layer" aria-hidden="true">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDelay: `${f.delay}s`,
            animationDuration: `${f.duration}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

export function ThemeDecor({ theme }: { theme: string }) {
  if (theme === 'christmas') return <Snow />;
  const symbols: Record<string, string[]> = {
    valentine: ['♥', '♡', '♥', '✿', '♡', '♥'],
    newyear: [],
    easter: ['✿', '❀', '✿', '❀', '✿', '❀'],
    sallah: ['☾', '☾', '☾', '☾', '☾'],
    school: ['✎', '✏', '✎', '✏'],
    independence: [],
    blackfriday: ['⚡', '⚡', '⚡'],
    default: [],
  };
  const list = symbols[theme] || [];
  if (!list.length) return null;
  return (
    <div className={`theme-decor decor-${theme}`} aria-hidden="true">
      {list.map((s, i) => (
        <span key={i} className={`decor-item decor-${i}`} style={{ left: `${[6, 82, 16, 90, 42, 70][i % 6]}%`, top: `${[18, 12, 72, 58, 30, 84][i % 6]}%`, animationDelay: `${i * 0.9}s` }}>
          {s}
        </span>
      ))}
    </div>
  );
}

export { Gift, Snowflake, PartyPopper, MapPin };
