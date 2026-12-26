'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../StoreContext';
import { AppLink, CategoryIcon, EmptyState, ProductCard, ProductGridSkeleton } from '../ui';
import type { Product } from '@/lib/types';

function StoreIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.2V20h13v-7.8" />
    </svg>
  );
}

const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'discount', label: 'Biggest discount' },
];

export default function ListingPage({ categorySlug }: { categorySlug?: string }) {
  const { route, path, query, navigate, categories, theme } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);

  const activeCategory = categorySlug || query.get('category') || '';
  const category = useMemo(() => categories.find((c) => c.slug === activeCategory), [categories, activeCategory]);

  const [q, setQ] = useState(query.get('q') || '');
  const [min, setMin] = useState(query.get('min') || '');
  const [max, setMax] = useState(query.get('max') || '');
  const [rating, setRating] = useState(query.get('rating') || '');
  const [sort, setSort] = useState(query.get('sort') || 'popular');
  const [inStock, setInStock] = useState(query.get('in_stock') === '1');
  const [flash, setFlash] = useState(query.get('flash') === '1');
  const [fresh, setFresh] = useState(query.get('new') === '1');
  const [store, setStore] = useState(query.get('store') || '');
  const [stores, setStores] = useState<{ store_name: string; label?: string; product_count: number }[]>([]);

  useEffect(() => {
    setStore(query.get('store') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  useEffect(() => {
    fetch('/api/stores', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => setStores(Array.isArray(data.stores) ? data.stores : []))
      .catch(() => {});
  }, []);

  const page = Math.max(1, Number(query.get('page')) || 1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams(query.toString());
    params.set('limit', '24');
    if (categorySlug) params.set('category', categorySlug);
    params.set('page', String(page));
    fetch(`/api/products?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setProducts(data.products || []);
        setTotal(Number(data.total || 0));
        setPages(Number(data.pages || 1));
      })
      .catch(() => {
        if (!cancelled) {
          setProducts([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // route covers all query changes; query is rebuilt from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, categorySlug, page]);

  function urlWith(overrides: Record<string, string | null>): string {
    const p = new URLSearchParams(query.toString());
    if (categorySlug && p.get('category')) p.delete('category');
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null || value === '') p.delete(key);
      else p.set(key, value);
    }
    if (!('page' in overrides)) p.delete('page');
    const qs = p.toString();
    return qs ? `${path}?${qs}` : path;
  }

  function applyFilters(e?: React.FormEvent) {
    e?.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (activeCategory && !categorySlug) p.set('category', activeCategory);
    if (min.trim()) p.set('min', String(Math.max(0, Math.round(Number(min) || 0))));
    if (max.trim()) p.set('max', String(Math.max(0, Math.round(Number(max) || 0))));
    if (rating) p.set('rating', rating);
    if (sort && sort !== 'popular') p.set('sort', sort);
    if (inStock) p.set('in_stock', '1');
    if (flash) p.set('flash', '1');
    if (fresh) p.set('new', '1');
    if (store) p.set('store', store);
    const qs = p.toString();
    navigate(qs ? `${path}?${qs}` : path);
    setDrawer(false);
  }

  function resetFilters() {
    setQ('');
    setMin('');
    setMax('');
    setRating('');
    setSort('popular');
    setInStock(false);
    setFlash(false);
    setFresh(false);
    setStore('');
    if (categorySlug) navigate(path);
    else if (activeCategory) navigate(`/category/${activeCategory}`);
    else navigate('/search');
  }

  const storeParam = query.get('store') || '';
  const hasFilters = Boolean(q || storeParam || query.get('min') || query.get('max') || query.get('rating') || query.get('in_stock') || query.get('flash') || query.get('new') || query.get('sort'));

  const chips: { label: string; url: string }[] = [];
  if (query.get('q')) chips.push({ label: `Search: ${query.get('q')}`, url: urlWith({ q: null }) });
  if (query.get('min')) chips.push({ label: `From ₦${Number(query.get('min')).toLocaleString('en-NG')}`, url: urlWith({ min: null }) });
  if (query.get('max')) chips.push({ label: `Up to ₦${Number(query.get('max')).toLocaleString('en-NG')}`, url: urlWith({ max: null }) });
  if (query.get('rating')) chips.push({ label: `Rated ${query.get('rating')}+`, url: urlWith({ rating: null }) });
  if (query.get('in_stock')) chips.push({ label: 'In stock', url: urlWith({ in_stock: null }) });
  if (query.get('flash')) chips.push({ label: 'Flash sale', url: urlWith({ flash: null }) });
  if (query.get('new')) chips.push({ label: 'New in', url: urlWith({ new: null }) });
  const storeLabel = storeParam === 'official' ? 'Omniseller Official Store' : storeParam;
  if (storeParam) chips.push({ label: `Store: ${storeLabel}`, url: urlWith({ store: null }) });

  let title = 'All products';
  if (storeParam) title = `Store: ${storeLabel}`;
  else if (category) title = category.name;
  else if (query.get('flash')) title = 'Flash Sales';
  else if (query.get('new')) title = 'New Arrivals';
  else if (query.get('q')) title = `Results for “${query.get('q')}”`;
  else if (activeCategory && !categories.length) title = 'Products';

  const filterBody = (
    <form className="filter-form" onSubmit={applyFilters}>
      <div className="filter-block">
        <h4>Search</h4>
        <div className="input-icon">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search in results" aria-label="Search in results" />
        </div>
      </div>
      <div className="filter-block">
        <h4>Price range (₦)</h4>
        <div className="price-range">
          <input type="number" min={0} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} placeholder="Min" aria-label="Minimum price" />
          <span>to</span>
          <input type="number" min={0} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Max" aria-label="Maximum price" />
        </div>
      </div>
      <div className="filter-block">
        <h4>Customer rating</h4>
        <div className="radio-list">
          {[['', 'Any rating'], ['4', '4 and up'], ['3', '3 and up']].map(([val, label]) => (
            <label key={val} className="check-row">
              <input type="radio" name="rating" checked={rating === val} onChange={() => setRating(val)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      {stores.length > 0 && (
        <div className="filter-block">
          <h4>Search by store</h4>
          <select value={store} onChange={(e) => setStore(e.target.value)} aria-label="Choose a store">
            <option value="">All stores</option>
            {stores.map((s) => (
              <option key={s.store_name} value={s.store_name}>{s.label || s.store_name} ({s.product_count})</option>
            ))}
          </select>
        </div>
      )}
      <div className="filter-block">
        <h4>Quick filters</h4>
        <label className="check-row"><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /><span>In stock only</span></label>
        <label className="check-row"><input type="checkbox" checked={flash} onChange={(e) => setFlash(e.target.checked)} /><span>Flash sale</span></label>
        <label className="check-row"><input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} /><span>New arrivals</span></label>
      </div>
      {!categorySlug && (
        <div className="filter-block">
          <h4>Category</h4>
          <div className="radio-list">
            <label className="check-row"><input type="radio" name="category" checked={!activeCategory} onChange={() => navigate(urlWith({ category: null }))} /><span>All categories</span></label>
            {categories.map((c) => (
              <label key={c.id} className="check-row">
                <input type="radio" name="category" checked={activeCategory === c.slug} onChange={() => navigate(urlWith({ category: c.slug }))} />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="filter-actions">
        <button type="submit" className="btn btn-primary btn-block">Show results</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={resetFilters}>Clear filters</button>
      </div>
    </form>
  );

  return (
    <div className="container page-pad listing-page">
      <div className="listing-top" data-reveal>
        <div>
          <span className="eyebrow">{query.get('flash') ? 'Limited-time prices' : query.get('new') ? 'Just landed' : 'Shop Omniseller'}</span>
          <h1>{title}</h1>
          <p className="listing-sub">{loading ? 'Loading products…' : `${total} ${total === 1 ? 'product' : 'products'} found`}</p>
        </div>
        {stores.length > 0 && (
          <div className="listing-sort listing-store-pick">
            <label htmlFor="store-select">Store</label>
            <select
              id="store-select"
              value={storeParam}
              onChange={(e) => {
                setStore(e.target.value);
                navigate(urlWith({ store: e.target.value || null }));
              }}
            >
              <option value="">All stores</option>
              {stores.map((s) => (
                <option key={s.store_name} value={s.store_name}>{s.label || s.store_name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="listing-sort">
          <label htmlFor="sort-select">Sort by</label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              navigate(urlWith({ sort: e.target.value === 'popular' ? null : e.target.value }));
            }}
          >
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {!categorySlug && (
        <div className="chip-row" data-reveal>
          <AppLink href={urlWith({ category: null })} className={`chip${!activeCategory ? ' on' : ''}`}>All</AppLink>
          {categories.map((c) => (
            <AppLink key={c.id} href={urlWith({ category: c.slug })} className={`chip${activeCategory === c.slug ? ' on' : ''}`}>
              <CategoryIcon name={c.icon} size={15} /> {c.name}
            </AppLink>
          ))}
        </div>
      )}

      {storeParam && (
        <div className="category-banner store-banner" data-reveal>
          <span className="cat-circle cat-circle-lg"><StoreIcon /></span>
          <p>You are shopping the <strong>{storeParam}</strong> store on Omniseller. Copy this page link to share the store. Every order stays safe inside Omniseller.</p>
        </div>
      )}

      {category && (
        <div className="category-banner" data-reveal>
          <span className="cat-circle cat-circle-lg"><CategoryIcon name={category.icon} size={28} /></span>
          <p>{theme === 'christmas' ? 'A little Christmas treat from the ' : 'Explore the '}{category.name.toLowerCase()} aisle. Good finds at fair prices, ready for pickup.</p>
        </div>
      )}

      {chips.length > 0 && (
        <div className="active-chips">
          {chips.map((c) => (
            <AppLink key={c.label} href={c.url} className="active-chip">{c.label} <X size={13} /></AppLink>
          ))}
          <button type="button" className="link-btn" onClick={resetFilters}>Clear all</button>
        </div>
      )}

      <div className="listing-layout">
        <aside className={`filters-aside${drawer ? ' open' : ''}`} aria-label="Filters">
          <div className="filters-head">
            <h3><SlidersHorizontal size={18} /> Filters</h3>
            <button type="button" className="icon-btn only-mobile" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={20} /></button>
          </div>
          {filterBody}
        </aside>
        {drawer && <div className="filter-backdrop" onClick={() => setDrawer(false)} />}

        <div className="listing-results">
          <div className="mobile-filter-bar">
            <button type="button" className="btn btn-outline" onClick={() => setDrawer(true)}><Filter size={16} /> Filters {chips.length ? `(${chips.length})` : ''}</button>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                navigate(urlWith({ sort: e.target.value === 'popular' ? null : e.target.value }));
              }}
              aria-label="Sort products"
            >
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          {loading ? (
            <ProductGridSkeleton count={9} />
          ) : products.length === 0 ? (
            query.get('q') ? (
              <EmptyState
                icon={<Search size={28} />}
                title={`No results for “${query.get('q')}”`}
                text="We do not have that item right now. Tell us what you want and we will look for it. We tell you when it is available."
                action={
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <AppLink href={`/request-item?name=${encodeURIComponent(query.get('q') || '')}`} className="btn btn-primary">Request this item</AppLink>
                    <button type="button" className="btn btn-outline" onClick={resetFilters}>Clear search</button>
                  </div>
                }
              />
            ) : (
              <EmptyState
                icon={<Search size={28} />}
                title="No products match those filters"
                text="Try a wider price range, another word, or clear your filters to see everything."
                action={<button type="button" className="btn btn-primary" onClick={resetFilters}>Clear filters</button>}
              />
            )
          ) : (
            <div className="product-grid product-grid-3">
              {products.map((p, i) => <ProductCard key={p.id} product={p} delay={(i % 3) * 50} />)}
            </div>
          )}

          {!loading && pages > 1 && (
            <div className="pagination">
              <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => navigate(urlWith({ page: String(page - 1) }))}>
                <ChevronLeft size={16} /> Previous
              </button>
              <div className="page-nums">
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" className={n === page ? 'on' : ''} onClick={() => navigate(urlWith({ page: String(n) }))}>{n}</button>
                ))}
              </div>
              <button type="button" className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => navigate(urlWith({ page: String(page + 1) }))}>
                Next <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
