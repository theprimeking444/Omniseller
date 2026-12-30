'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ChevronLeft, ChevronRight, CreditCard, Heart, MapPin, MessageSquareText, Minus, Plus, ShieldCheck, ShoppingCart,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import { Alert, AppLink, EmptyState, ProductCard, ProductImage, SectionHead, Spinner } from '../ui';
import { ReviewForm } from './MiscPages';
import { discountPercent, formatDate, naira } from '@/lib/format';
import type { Product, Review } from '@/lib/types';

export default function ProductPage({ slug }: { slug: string }) {
  const { addToCart, wishlist, toggleWishlist, navigate, dataVersion, user, openAuth, path, toast, bump } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const myReviewId = user ? reviews.find((r) => r.user_id === user.id)?.id : undefined;

  useEffect(() => {
    if (!myReviewId) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [myReviewId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setProduct(null);
    setImgIndex(0);
    setQty(1);
    setShowReviewForm(false);
    setEditOpen(false);
    setNow(Date.now());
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
        setSize(p.sizes?.length ? p.sizes[0] : '');
        setColor(p.colors?.length ? p.colors[0] : '');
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
    if (product.stock <= 0) return false;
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
  const lowStock = product.stock > 0 && product.stock <= 5;
  const optionsMissing = (product.sizes?.length || 0) > 0 && !size ? 'size' : (product.colors?.length || 0) > 0 && !color ? 'colour' : '';

  function pickedOptions() {
    if (!product) return { size: null as string | null, color: null as string | null };
    return {
      size: size || product.sizes?.[0] || null,
      color: color || product.colors?.[0] || null,
    };
  }

  function handleAdd(e: React.MouseEvent<HTMLButtonElement>) {
    if (!product || product.stock <= 0) return;
    const opts = pickedOptions();
    if (opts.size && !size) setSize(opts.size);
    if (opts.color && !color) setColor(opts.color);
    addToCart(product, { qty, ...opts }, { clientX: e.clientX, clientY: e.clientY });
  }

  function buyNow() {
    if (!product || product.stock <= 0) return;
    const opts = pickedOptions();
    if (opts.size && !size) setSize(opts.size);
    if (opts.color && !color) setColor(opts.color);
    addToCart(product, { qty, ...opts });
    navigate('/checkout');
  }

  const reviewWord = reviews.length === 1 ? 'review' : 'reviews';
  const myReview = user ? reviews.find((r) => r.user_id === user.id) : null;
  const editSecondsLeft = myReview
    ? Math.max(0, 300 - Math.floor((now - Date.parse(myReview.created_at.includes('T') ? myReview.created_at : `${myReview.created_at.replace(' ', 'T')}Z`)) / 1000))
    : 0;
  const canEditReview = Boolean(myReview) && editSecondsLeft > 0;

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
                {product.is_flash ? <span className="tag tag-flash">Flash sale</span> : null}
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
            <AppLink href={product.store_name ? `/search?store=${encodeURIComponent(product.store_name)}` : '/search?store=official'} className="pc-store">
              Sold by <strong>{product.store_name || 'Official Store'}</strong>
            </AppLink>

            <div className="pd-rating-row">
              {reviews.length > 0 ? (
                <>
                  <span className="rating-badge">{Number(product.rating || 0).toFixed(1)} out of 5</span>
                  <a href="#reviews" className="text-link plain">{reviews.length} {reviewWord}</a>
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

            <div className={`stock-line${product.stock <= 0 ? ' out' : lowStock ? ' low' : ''}`}>
              <span className="stock-dot" />
              {product.stock <= 0 ? 'Sold out' : lowStock ? `Only ${product.stock} left in stock` : 'In stock and ready to order'}
            </div>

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

            {product.stock > 0 && (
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
              {product.stock <= 0 ? (
                <button type="button" className="btn btn-primary btn-lg" disabled>Sold out</button>
              ) : (
                <button type="button" className="btn btn-primary btn-lg" onClick={handleAdd} disabled={!canBuy} title={optionsMissing ? `Choose a ${optionsMissing} first` : undefined}>
                  <ShoppingCart size={18} /> Add to cart
                </button>
              )}
              {product.stock > 0 && (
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
            {product.stock > 0 && optionsMissing && (
              <p className="option-hint">Choose a {optionsMissing} to add this item to your cart.</p>
            )}

            <div className="pd-perks">
              <div><MapPin size={18} /><span><strong>Pickup at UNIPORT or CHOBA, or delivery</strong><small>Choose pickup or delivery in Port Harcourt at checkout.</small></span></div>
              <div><CreditCard size={18} /><span><strong>Pay online with Paystack</strong><small>Your payment is confirmed before pickup.</small></span></div>
              <div><ShieldCheck size={18} /><span><strong>Reviews from shoppers</strong><small>Sign in to rate and review any product.</small></span></div>
            </div>
          </div>
        </div>

        <div className="pd-details-grid">
          <section className="pd-description" data-reveal>
            <span className="eyebrow">The details</span>
            <h2>About this item</h2>
            <p>{product.description}</p>
            <p className="muted small">{product.store_name ? `Sold by ${product.store_name} on Omniseller.` : 'Sold and packed by Official Store.'} Need help? Visit the <AppLink href="/help" className="inline-link">help page</AppLink>.</p>
          </section>
          <aside className="pd-side-card" data-reveal>
            <h3>How pickup works</h3>
            <ol className="steps-mini">
              <li><span>1</span><div><strong>Order and pay online</strong><p>Secure checkout with Paystack.</p></div></li>
              <li><span>2</span><div><strong>Wait for “Ready for pickup”</strong><p>Track it under Orders.</p></div></li>
              <li><span>3</span><div><strong>Collect and enter your code</strong><p>Show your order code, then confirm collection.</p></div></li>
            </ol>
            <p className="summary-help">Official Store orders placed before 11:49 PM are ready for pickup the next day. Orders from other vendor stores placed before 6:00 PM are ready for pickup the next day.</p>
          </aside>
        </div>

        <section className="reviews-section" id="reviews" data-reveal>
          <div className="reviews-head">
            <div>
              <span className="eyebrow">Reviews</span>
              <h2>Ratings &amp; reviews</h2>
            </div>
            {reviews.length > 0 ? (
              <div className="reviews-score">
                <strong>{Number(product.rating || 0).toFixed(1)}</strong>
                <div>
                  <span>out of 5</span>
                  <span>{reviews.length} {reviewWord}</span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="reviews-action-row">
            {myReview ? (
              <>
                <span className="reviewed-note"><MessageSquareText size={14} /> You reviewed this product{canEditReview ? ` — you can edit it for ${Math.floor(editSecondsLeft / 60)}:${String(editSecondsLeft % 60).padStart(2, '0')} more.` : '.'}</span>
                {canEditReview && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditOpen((v) => !v)} aria-expanded={editOpen}>
                    {editOpen ? 'Close edit' : 'Edit review'}
                  </button>
                )}
              </>
            ) : user ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowReviewForm((v) => !v)} aria-expanded={showReviewForm}>
                <MessageSquareText size={16} /> {showReviewForm ? 'Close review form' : 'Write a review'}
              </button>
            ) : (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => openAuth('login', path)}>
                <MessageSquareText size={16} /> Sign in to write a review
              </button>
            )}
          </div>

          {editOpen && myReview && canEditReview && (
            <div className="pending-card review-add-card" data-reveal>
              <h3>Edit your review</h3>
              {editSecondsLeft > 0 && <p className="summary-help">You can change this review until 5 minutes after you posted it.</p>}
              <ReviewForm
                review={{ id: myReview.id, rating: myReview.rating, body: myReview.body }}
                target={{ productId: product.id, productTitle: product.title, productSlug: product.slug }}
                onDone={() => {
                  setEditOpen(false);
                  toast('Your review is updated.');
                  bump();
                }}
              />
            </div>
          )}

          {showReviewForm && user && !myReview && (
            <div className="pending-card review-add-card" data-reveal>
              <h3>Write a review</h3>
              <ReviewForm
                target={{ productId: product.id, productTitle: product.title, productSlug: product.slug }}
                onDone={() => {
                  setShowReviewForm(false);
                  toast('Your review is live.');
                  bump();
                }}
              />
            </div>
          )}

          {reviews.length === 0 ? (
            <div className="be-first">
              <div className="be-first-icon"><MessageSquareText size={26} /></div>
              <div>
                <h3>Be the first to review</h3>
                <p>Try this item? Share your experience. Sign in, click “Write a review” and pick a rating.</p>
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
                  </div>
                  <span className="rating-badge">Rated {r.rating} out of 5</span>
                  <p>{r.body}</p>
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
