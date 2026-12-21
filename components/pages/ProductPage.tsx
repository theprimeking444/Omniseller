'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ChevronLeft, ChevronRight, CreditCard, Heart, Info, MapPin, MessageSquareText, Minus, Plus, ShieldCheck, ShoppingCart,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { Alert, AppLink, EmptyState, ProductCard, ProductImage, SectionHead, Spinner } from '../ui';
import { discountPercent, formatDate, naira } from '@/lib/format';
import type { Product, Review } from '@/lib/types';

export default function ProductPage({ slug }: { slug: string }) {
  const { addToCart, wishlist, toggleWishlist, navigate, dataVersion, user } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setProduct(null);
    setImgIndex(0);
    setQty(1);
    fetch(`/api/products/${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok || !data.product) {
          setNotFound(true);
          return;
        }
        const p = data.product as Product;
        setProduct(p);
        setReviews(data.reviews || []);
        setRelated(data.related || []);
        setSize(p.sizes?.length === 1 ? p.sizes[0] : '');
        setColor(p.colors?.length === 1 ? p.colors[0] : '');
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
  }, [slug, dataVersion]);

  const saved = product ? wishlist.includes(product.id) : false;
  const images = product?.images || [];
  const canBuy = useMemo(() => {
    if (!product) return false;
    if (product.is_sample || product.stock <= 0) return false;
    if (product.sizes?.length && !size) return false;
    if (product.colors?.length && !color) return false;
    return true;
  }, [product, size, color]);

  if (loading) {
    return (
      <div className="container page-pad">
        <div className="sk sk-line" style={{ width: 220, marginBottom: 24 }} />
        <div className="product-layout">
          <div className="sk sk-main-img" />
          <div>
            <div className="sk sk-line" style={{ width: '30%' }} />
            <div className="sk sk-line sk-title" style={{ width: '85%' }} />
            <div className="sk sk-line" style={{ width: '45%' }} />
            <div className="sk sk-line sk-price" style={{ width: '34%', height: 36, margin: '22px 0' }} />
            <div className="sk sk-line" style={{ width: '100%', height: 52 }} />
            <div className="sk sk-line" style={{ width: '100%', height: 50, marginTop: 12 }} />
            <div className="sk sk-line" style={{ width: '70%', marginTop: 22 }} />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="container page-pad">
        <EmptyState
          title="We could not find that product"
          text="It may have been removed, or the link may be wrong."
          action={<AppLink href="/search" className="btn btn-primary">Browse all products</AppLink>}
        />
      </div>
    );
  }

  const pct = product.was_price_confirmed && product.compare_at_price ? discountPercent(product.price, product.compare_at_price) : 0;
  const lowStock = !product.is_sample && product.stock > 0 && product.stock <= 5;
  const optionsMissing = (product.sizes?.length || 0) > 0 && !size ? 'size' : (product.colors?.length || 0) > 0 && !color ? 'colour' : '';

  function handleAdd(e: React.MouseEvent<HTMLButtonElement>) {
    if (!product || !canBuy) return;
    addToCart(product, { qty, size: size || null, color: color || null }, { clientX: e.clientX, clientY: e.clientY });
  }

  function buyNow() {
    if (!product || !canBuy) return;
    addToCart(product, { qty, size: size || null, color: color || null });
    navigate('/checkout');
  }

  const reviewWord = reviews.length === 1 ? 'review' : 'reviews';

  return (
    <div className="product-page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <AppLink href="/"><ArrowLeft size={14} /> Home</AppLink>
          <span>/</span>
          {product.category_slug ? <AppLink href={`/category/${product.category_slug}`}>{product.category_name}</AppLink> : <span>{product.category_name}</span>}
          <span>/</span>
          <em>{product.title}</em>
        </nav>

        <div className="product-layout">
          <div className="pd-gallery" data-reveal>
            <div className="pd-main-media">
              <ProductImage src={images[imgIndex]} alt={product.title} icon={product.category_icon} className="pd-main-img" />
              <div className="pc-badges">
                {pct > 0 && <span className="tag tag-discount">-{pct}%</span>}
                {product.is_sample ? <span className="tag tag-sample">Sample</span> : null}
                {!product.is_sample && product.is_flash ? <span className="tag tag-flash">Flash sale</span> : null}
              </div>
              {images.length > 1 && (
                <>
                  <button type="button" className="gal-arrow left" onClick={() => setImgIndex((i) => (i - 1 + images.length) % images.length)} aria-label="Previous image"><ChevronLeft size={20} /></button>
                  <button type="button" className="gal-arrow right" onClick={() => setImgIndex((i) => (i + 1) % images.length)} aria-label="Next image"><ChevronRight size={20} /></button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="pd-thumbs">
                {images.map((src, i) => (
                  <button key={`${src}-${i}`} type="button" className={i === imgIndex ? 'on' : ''} onClick={() => setImgIndex(i)} aria-label={`View image ${i + 1}`}>
                    <ProductImage src={src} alt={`${product.title} view ${i + 1}`} icon={product.category_icon} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pd-info" data-reveal>
            <AppLink href={`/category/${product.category_slug}`} className="pd-cat">{product.category_name}</AppLink>
            <h1>{product.title}</h1>

            <div className="pd-rating-row">
              {reviews.length > 0 ? (
                <>
                  <span className="rating-badge">{Number(product.rating || 0).toFixed(1)} out of 5</span>
                  <a href="#reviews" className="text-link plain">{reviews.length} {product.is_sample ? 'demo ' : ''}{reviewWord}</a>
                </>
              ) : (
                <span className="muted">No reviews yet</span>
              )}
            </div>

            <div className="pd-price-row">
              <span className="pd-price">{naira(product.price)}</span>
              {pct > 0 && product.compare_at_price && (
                <>
                  <span className="pd-was">{naira(product.compare_at_price)}</span>
                  <span className="tag tag-discount">Save {pct}%</span>
                </>
              )}
            </div>

            {product.is_sample ? (
              <div className="sample-note">
                <Info size={18} />
                <div>
                  <strong>Sample listing — not for sale</strong>
                  <p>This shows how the product page looks. It becomes orderable only after Omniseller replaces it with real stock. Demo reviews are for preview and are not customer testimonials.</p>
                </div>
              </div>
            ) : (
              <div className={`stock-line${product.stock <= 0 ? ' out' : lowStock ? ' low' : ''}`}>
                <span className="stock-dot" />
                {product.stock <= 0 ? 'Sold out' : lowStock ? `Only ${product.stock} left in stock` : 'In stock and ready to order'}
              </div>
            )}

            {product.sizes?.length > 0 && (
              <div className="pd-options">
                <div className="pd-option-head"><span>Size</span><em>{size || 'Choose a size'}</em></div>
                <div className="opt-row">
                  {product.sizes.map((s) => (
                    <button key={s} type="button" className={`opt-pill${size === s ? ' on' : ''}`} onClick={() => setSize(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}

            {product.colors?.length > 0 && (
              <div className="pd-options">
                <div className="pd-option-head"><span>Colour / style</span><em>{color || 'Choose an option'}</em></div>
                <div className="opt-row">
                  {product.colors.map((c) => (
                    <button key={c} type="button" className={`opt-pill${color === c ? ' on' : ''}`} onClick={() => setColor(c)}>{c}</button>
                  ))}
                </div>
              </div>
            )}

            {!product.is_sample && product.stock > 0 && (
              <div className="pd-qty-row">
                <span>Quantity</span>
                <div className="qty-stepper">
                  <button type="button" onClick={() => setQty((v) => Math.max(1, v - 1))} disabled={qty <= 1} aria-label="Decrease quantity"><Minus size={15} /></button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => setQty((v) => Math.min(product.stock, v + 1))} disabled={qty >= product.stock} aria-label="Increase quantity"><Plus size={15} /></button>
                </div>
              </div>
            )}

            <div className="pd-actions">
              {product.is_sample ? (
                <button type="button" className="btn btn-primary btn-lg" disabled>Sample — not for sale</button>
              ) : product.stock <= 0 ? (
                <button type="button" className="btn btn-primary btn-lg" disabled>Sold out</button>
              ) : (
                <button type="button" className="btn btn-primary btn-lg" onClick={handleAdd} disabled={!canBuy} title={optionsMissing ? `Choose a ${optionsMissing} first` : undefined}>
                  <ShoppingCart size={18} /> Add to cart
                </button>
              )}
              {!product.is_sample && product.stock > 0 && (
                <button type="button" className="btn btn-dark btn-lg" onClick={buyNow} disabled={!canBuy} title={optionsMissing ? `Choose a ${optionsMissing} first` : undefined}>
                  Buy now
                </button>
              )}
              <button
                type="button"
                className={`btn btn-outline btn-lg pd-wish${saved ? ' is-saved' : ''}`}
                onClick={(e) => toggleWishlist(product.id, e)}
                aria-pressed={saved}
              >
                <Heart size={18} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Wishlist'}
              </button>
            </div>
            {!product.is_sample && product.stock > 0 && optionsMissing && (
              <p className="option-hint">Choose a {optionsMissing} to add this item to your cart.</p>
            )}

            <div className="pd-perks">
              <div><MapPin size={18} /><span><strong>Pickup at UNIPORT or CHOBA</strong><small>Choose your point at checkout.</small></span></div>
              <div><CreditCard size={18} /><span><strong>Pay online with Paystack</strong><small>Your payment is confirmed before pickup.</small></span></div>
              <div><ShieldCheck size={18} /><span><strong>Reviews after pickup</strong><small>Only customers who collected an item can review it.</small></span></div>
            </div>
          </div>
        </div>

        <div className="pd-details-grid">
          <section className="pd-description" data-reveal>
            <span className="eyebrow">The details</span>
            <h2>About this item</h2>
            <p>{product.description}</p>
            {product.is_sample ? (
              <p className="muted small">Sample prices are realistic estimates based on similar items sold in Nigeria. They are not offers to sell.</p>
            ) : (
              <p className="muted small">Sold and packed by Omniseller. Need help? Visit the <AppLink href="/help" className="inline-link">help page</AppLink>.</p>
            )}
          </section>
          <aside className="pd-side-card" data-reveal>
            <h3>How pickup works</h3>
            <ol className="steps-mini">
              <li><span>1</span><div><strong>Order and pay online</strong><p>Secure checkout with Paystack.</p></div></li>
              <li><span>2</span><div><strong>Wait for “Ready for pickup”</strong><p>Track it under Orders.</p></div></li>
              <li><span>3</span><div><strong>Collect and enter your code</strong><p>Show your order code, then confirm collection.</p></div></li>
            </ol>
          </aside>
        </div>

        <section className="reviews-section" id="reviews" data-reveal>
          <div className="reviews-head">
            <div>
              <span className="eyebrow">{product.is_sample ? 'Design preview' : 'Real experiences'}</span>
              <h2>{product.is_sample ? 'Sample reviews' : 'Ratings & reviews'}</h2>
            </div>
            {reviews.length > 0 ? (
              <div className="reviews-score">
                <strong>{Number(product.rating || 0).toFixed(1)}</strong>
                <div>
                  <span>out of 5</span>
                  <span>{reviews.length} {product.is_sample ? 'demo ' : ''}{reviewWord}</span>
                </div>
              </div>
            ) : null}
          </div>

          {reviews.length === 0 ? (
            <div className="be-first">
              <div className="be-first-icon"><MessageSquareText size={26} /></div>
              <div>
                <h3>Be the first to review</h3>
                <p>Bought this item? Once you confirm pickup, you can rate it, write a review and add photos from your account.</p>
                {user ? <AppLink href="/reviews" className="btn btn-outline btn-sm">Go to pending reviews</AppLink> : null}
              </div>
            </div>
          ) : (
            <div className="review-grid">
              {reviews.map((r) => (
                <article className="review-card" key={r.id}>
                  <div className="review-top">
                    <span className="review-avatar" aria-hidden="true">{r.author_name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}</span>
                    <div className="review-meta">
                      <strong>{r.author_name}</strong>
                      <span>{formatDate(r.created_at)}</span>
                    </div>
                    {r.is_demo ? <span className="demo-tag">Demo review</span> : null}
                  </div>
                  <span className="rating-badge">Rated {r.rating} out of 5</span>
                  <p>{r.body}</p>
                  {r.photos?.length > 0 && (
                    <div className="review-photos">
                      {r.photos.map((src) => (
                        <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt="Customer review photo" /></a>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {related.length > 0 && (
          <section className="section related-section">
            <SectionHead eyebrow="You may also like" title={`More from ${product.category_name}`} href={`/category/${product.category_slug}`} />
            <div className="product-grid">
              {related.map((p, i) => <ProductCard key={p.id} product={p} delay={i * 60} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
