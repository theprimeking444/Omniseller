'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart, House, LayoutGrid, Search, ShoppingCart, UserRound, Package, ChevronRight, Menu, X, TimerReset, Ticket, ShieldCheck, Store, ShoppingBag, Truck,
} from 'lucide-react';
import { StoreContext, type AuthMode, type StoreContextValue } from './StoreContext';
import AuthForm from './AuthForm';
import { RouteLoader, SplashScreen } from './BrandLoader';
import { AppLink, AvatarImage, CategoryIcon, Logo, Modal, ProductImage, ThemeDecor } from './ui';
import { naira } from '@/lib/format';
import HomePage from './pages/HomePage';
import ListingPage from './pages/ListingPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage, { OrderDetailPage } from './pages/OrdersPage';
import AccountPage from './pages/AccountPage';
import VendorPage from './pages/VendorPage';
import AdminPage from './pages/AdminPage';
import RequestItemPage from './pages/RequestItemPage';
import { CategoriesPage, ForgotPasswordPage, HelpPage, LoginPage, PendingReviewsPage, ResetPasswordPage, VouchersPage, WishlistPage } from './pages/MiscPages';
import { getTheme } from '@/lib/themes';
import type { CartItem, Category, Product, User } from '@/lib/types';

type Toast = { id: number; message: string; tone: 'ok' | 'error' };

const CART_KEY = 'omniseller_cart_v1';

export default function StoreApp({ initialPath }: { initialPath: string }) {
  const [route, setRoute] = useState(initialPath);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [theme, setTheme] = useState('christmas');
  const [config, setConfig] = useState({ paystackEnabled: false });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [wishlistLoaded, setWishlistLoaded] = useState(false);
  const [auth, setAuth] = useState<{ open: boolean; mode: AuthMode; next: string | null }>({ open: false, mode: 'login', next: null });
  const [menuOpen, setMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dataVersion, setDataVersion] = useState(0);
  const [searchQ, setSearchQ] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [suggestFor, setSuggestFor] = useState('');
  const searchFormRef = useRef<HTMLFormElement | null>(null);
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [showSplash, setShowSplash] = useState(true);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeLeaving, setRouteLeaving] = useState(false);
  const navHide = useRef<number | undefined>(undefined);
  const navDone = useRef<number | undefined>(undefined);
  const toastId = useRef(1);

  const path = route.split('?')[0] || '/';
  const queryString = route.split('?')[1] || '';
  const query = useMemo(() => new URLSearchParams(queryString), [queryString]);
  const seg = useMemo(() => path.split('/').filter(Boolean), [path]);

  const bump = useCallback(() => setDataVersion((v) => v + 1), []);

  const toast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (opts?.replace) window.history.replaceState({}, '', to);
    else window.history.pushState({}, '', to);
    setRoute(window.location.pathname + window.location.search);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      window.clearTimeout(navHide.current);
      window.clearTimeout(navDone.current);
      setRouteLeaving(false);
      setRouteLoading(true);
      navHide.current = window.setTimeout(() => setRouteLeaving(true), 560);
      navDone.current = window.setTimeout(() => {
        setRouteLoading(false);
        setRouteLeaving(false);
      }, 820);
    }
  }, []);

  useEffect(() => () => {
    window.clearTimeout(navHide.current);
    window.clearTimeout(navDone.current);
  }, []);

  useEffect(() => {
    setRoute(window.location.pathname + window.location.search);
    const onPop = () => {
      setRoute(window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    setSearchQ(path === '/search' ? query.get('q') || '' : '');
    setSuggestOpen(false);
  }, [path, query]);

  // Live item suggestions while the buyer types. If nothing matches, offer to request the item.
  useEffect(() => {
    const term = searchQ.trim();
    if (term.length < 2) {
      setSuggestions([]);
      setSuggestFor('');
      setSuggestLoading(false);
      return;
    }
    setSuggestOpen(true);
    setSuggestLoading(true);
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch(`/api/products?q=${encodeURIComponent(term)}&limit=6`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          setSuggestions(Array.isArray(data.products) ? data.products.slice(0, 6) : []);
          setSuggestFor(term);
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
            setSuggestFor(term);
          }
        })
        .finally(() => {
          if (!cancelled) setSuggestLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQ]);

  useEffect(() => {
    if (!suggestOpen) return;
    const onDown = (e: MouseEvent) => {
      if (searchFormRef.current && !searchFormRef.current.contains(e.target as Node)) setSuggestOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSuggestOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [suggestOpen]);

  // Every page opens from the top, so people always see where they are.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [route]);

  useEffect(() => {
    setMenuOpen(false);
  }, [route]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      setUser(data.user || null);
    } catch {
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setCategories(data.categories || []);
    } catch {
      /* the page can still load without categories */
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (typeof data.theme === 'string') setTheme(data.theme);
        setConfig({ paystackEnabled: Boolean(data.paystackEnabled) });
      }
    } catch {
      /* keep defaults */
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch('/api/wishlist', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      setWishlist(Array.isArray(data.ids) ? data.ids : []);
    } catch {
      /* ignore */
    } finally {
      setWishlistLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshCategories();
    refreshConfig();
    fetch('/api/socials', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => setSocials((data.links || {}) as Record<string, string>))
      .catch(() => {});
  }, [refreshUser, refreshCategories, refreshConfig]);

  // Tell customers when an item they asked for becomes available (browser notification).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch('/api/item-requests', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        const list = (data.requests || []) as { id: number; title: string; status: string; notify_browser: number }[];
        let shown: number[] = [];
        try {
          shown = JSON.parse(localStorage.getItem('omni_req_notified') || '[]');
        } catch {
          shown = [];
        }
        const fresh = list.filter((r) => r.status === 'available' && r.notify_browser && !shown.includes(r.id));
        if (!fresh.length) return;
        fresh.slice(0, 3).forEach((r) => {
          try {
            new Notification('Omniseller', { body: `“${r.title}” is now available on Omniseller.` });
          } catch {
            /* some browsers do not show this notification */
          }
        });
        try {
          localStorage.setItem('omni_req_notified', JSON.stringify([...shown, ...fresh.map((r) => r.id)]));
        } catch {
          /* ignore storage errors */
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setWishlist([]);
      setWishlistLoaded(true);
      return;
    }
    setWishlistLoaded(false);
    refreshWishlist();
  }, [user, refreshWishlist]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setCart(
          parsed
            .filter((i) => i && Number.isFinite(Number(i.productId)) && Number(i.qty) > 0)
            .map((i) => ({
              productId: Number(i.productId),
              slug: String(i.slug || ''),
              title: String(i.title || 'Item'),
              price: Number(i.price) || 0,
              image: String(i.image || ''),
              qty: Number(i.qty),
              size: i.size ? String(i.size) : null,
              color: i.color ? String(i.color) : null,
              stock: Number(i.stock) || 0,
            })),
        );
      }
    } catch {
      /* ignore broken local cart */
    } finally {
      setCartLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage may be unavailable in private mode */
    }
  }, [cart, cartLoaded]);

  // Reveal cards as they scroll into view. Elements added later are picked up too.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
    );
    const observeAll = () => document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((el) => io.observe(el));
    observeAll();
    const mo = new MutationObserver(observeAll);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, i) => sum + i.price * i.qty, 0), [cart]);

  const flyToCart = useCallback((image: string, point?: { clientX: number; clientY: number }) => {
    if (!point || !image) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const target = document.getElementById('cart-target');
    if (!target) return;
    const t = target.getBoundingClientRect();
    const img = document.createElement('img');
    img.src = image;
    img.className = 'fly-item';
    img.alt = '';
    img.style.left = `${point.clientX - 28}px`;
    img.style.top = `${point.clientY - 28}px`;
    document.body.appendChild(img);
    requestAnimationFrame(() => {
      const dx = t.left + t.width / 2 - point.clientX;
      const dy = t.top + t.height / 2 - point.clientY;
      img.style.transform = `translate(${dx}px, ${dy}px) scale(0.18)`;
      img.style.opacity = '0.15';
    });
    window.setTimeout(() => img.remove(), 750);
  }, []);

  const addToCart = useCallback(
    (product: Product, opts?: { qty?: number; size?: string | null; color?: string | null }, event?: { clientX: number; clientY: number }) => {
      if (product.stock <= 0) {
        toast('This item is sold out.', 'error');
        return;
      }
      const qty = Math.max(1, Math.round(opts?.qty || 1));
      const size = opts?.size ?? null;
      const color = opts?.color ?? null;
      const existing = cart.find((i) => i.productId === product.id && i.size === size && i.color === color);
      const already = existing?.qty || 0;
      if (already + qty > product.stock) {
        toast(`Only ${product.stock} in stock for this option.`, 'error');
        return;
      }
      if (existing) {
        setCart((prev) => prev.map((i) => (i === existing ? { ...i, qty: i.qty + qty, price: product.price, stock: product.stock } : i)));
      } else {
        setCart((prev) => [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            title: product.title,
            price: product.price,
            image: product.images?.[0] || '',
            qty,
            size,
            color,
            stock: product.stock,
          },
        ]);
      }
      toast(`${product.title} added to your cart.`);
      flyToCart(product.images?.[0], event);
    },
    [cart, flyToCart, toast],
  );

  const updateQty = useCallback(
    (productId: number, size: string | null, color: string | null, qty: number) => {
      setCart((prev) => {
        const item = prev.find((i) => i.productId === productId && i.size === size && i.color === color);
        if (!item) return prev;
        const next = Math.min(Math.max(1, Math.round(qty)), Math.max(1, item.stock || 99));
        if (Math.round(qty) > next) toast(`Only ${next} in stock for this option.`, 'error');
        return prev.map((i) => (i === item ? { ...i, qty: next } : i));
      });
    },
    [toast],
  );

  const removeFromCart = useCallback((productId: number, size: string | null, color: string | null) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        toast('Sign in to save items to your wishlist.');
        setAuth({ open: true, mode: 'login', next: path === '/login' ? '/' : route });
        return;
      }
      const exists = wishlist.includes(productId);
      setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [productId, ...prev]));
      try {
        const res = exists
          ? await fetch(`/api/wishlist?productId=${productId}`, { method: 'DELETE' })
          : await fetch('/api/wishlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: productId }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Wishlist update failed');
        setWishlist(Array.isArray(data.ids) ? data.ids : []);
        toast(exists ? 'Removed from your wishlist.' : 'Saved to your wishlist.');
      } catch (error) {
        setWishlist((prev) => (exists ? [productId, ...prev] : prev.filter((id) => id !== productId)));
        toast(error instanceof Error ? error.message : 'We could not update your wishlist.', 'error');
      }
    },
    [user, wishlist, path, route, toast],
  );

  const openAuth = useCallback((mode: AuthMode = 'login', next?: string) => {
    setAuth({ open: true, mode, next: next || null });
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* sign out locally even if the request fails */
    }
    setUser(null);
    setWishlist([]);
    toast('You are signed out.');
    bump();
    navigate('/');
  }, [bump, navigate, toast]);

  function handleAuthed(u: User) {
    const next = auth.next;
    setUser(u);
    setAuth({ open: false, mode: 'login', next: null });
    bump();
    if (next) navigate(next);
    else if (u.role === 'admin') navigate('/admin');
    else if (path === '/login') navigate(query.get('next') || '/');
    else bump();
  }

  const themeInfo = getTheme(theme);
  const ctx: StoreContextValue = {
    route,
    path,
    query,
    navigate,
    user,
    authReady,
    refreshUser,
    logout,
    categories,
    refreshCategories,
    theme,
    config,
    refreshConfig,
    cart,
    cartLoaded,
    cartCount,
    cartSubtotal,
    addToCart,
    updateQty,
    removeFromCart,
    clearCart,
    wishlist,
    wishlistLoaded,
    toggleWishlist,
    openAuth,
    toast,
    flyToCart,
    dataVersion,
    bump,
    refreshWishlist,
  };

  const categoriesActive = path === '/categories' || path.startsWith('/category/');
  const ordersActive = path === '/orders' || path.startsWith('/order/');
  const accountActive = ['/account', '/login', '/wishlist', '/reviews', '/vendor', '/admin'].some((p) => path === p || path.startsWith(p + '/'));

  let page: React.ReactNode;
  switch (seg[0]) {
    case undefined:
      page = <HomePage />;
      break;
    case 'categories':
      page = <CategoriesPage />;
      break;
    case 'category':
      page = <ListingPage categorySlug={seg[1] || ''} />;
      break;
    case 'search':
      page = <ListingPage />;
      break;
    case 'product':
      page = <ProductPage slug={seg[1] || ''} />;
      break;
    case 'cart':
      page = <CartPage />;
      break;
    case 'checkout':
      page = <CheckoutPage />;
      break;
    case 'orders':
      page = <OrdersPage />;
      break;
    case 'order':
      page = <OrderDetailPage id={seg[1] || ''} />;
      break;
    case 'account':
      page = <AccountPage />;
      break;
    case 'wishlist':
      page = <WishlistPage />;
      break;
    case 'vouchers':
      page = <VouchersPage />;
      break;
    case 'reviews':
      page = <PendingReviewsPage />;
      break;
    case 'help':
      page = <HelpPage />;
      break;
    case 'request-item':
      page = <RequestItemPage />;
      break;
    case 'login':
      page = <LoginPage />;
      break;
    case 'forgot-password':
      page = <ForgotPasswordPage />;
      break;
    case 'reset-password':
      page = <ResetPasswordPage />;
      break;
    case 'vendor':
      page = <VendorPage />;
      break;
    case 'admin':
      page = <AdminPage />;
      break;
    default:
      page = (
        <div className="container page-pad">
          <div className="empty-state">
            <div className="empty-icon"><Search size={28} /></div>
            <h3>This page took a wrong turn.</h3>
            <p>The page you asked for does not exist.</p>
            <div className="empty-action"><AppLink href="/" className="btn btn-primary">Back to home</AppLink></div>
          </div>
        </div>
      );
  }

  return (
    <StoreContext.Provider value={ctx}>
      <div className={`app theme-${theme}`}>
        <ThemeDecor theme={theme} />

        {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
        {routeLoading && !showSplash && <RouteLoader leaving={routeLeaving} />}

        <div className="top-strip">
          <div className="strip-ticker">
            <div className="strip-track">
              {[0, 1].map((copy) => (
                <span className="strip-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
                  <span className="strip-greeting"><Truck size={15} /> Pickup at UNIPORT &amp; CHOBA · Delivery within Port Harcourt · Buyer protection</span>
                  <span className="strip-dot">•</span>
                  <span className="strip-greeting">Pay safely with Paystack</span>
                  <span className="strip-dot">•</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <header className="site-header">
          <div className="container header-inner">
            <button
              type="button"
              className="icon-btn menu-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={22} />
            </button>
            <Logo />
            <form
              ref={searchFormRef}
              className="header-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                setSuggestOpen(false);
                const q = searchQ.trim();
                navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
              }}
            >
              <Search size={17} />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onFocus={() => { if (searchQ.trim().length >= 2) setSuggestOpen(true); }}
                placeholder="Search air fryers, earbuds, beauty, fashion…"
                aria-label="Search products"
                autoComplete="off"
              />
              <button type="submit" aria-label="Search"><Search size={15} /><span>Search</span></button>
              {suggestOpen && searchQ.trim().length >= 2 && (
                <div className="search-suggest" role="listbox" aria-label="Item suggestions">
                  {suggestLoading && !suggestFor ? (
                    <div className="ss-empty">Searching…</div>
                  ) : suggestions.length > 0 ? (
                    <>
                      {suggestions.map((p) => (
                        <AppLink key={p.id} href={`/product/${p.slug}`} className="ss-item">
                          <span className="ss-thumb"><ProductImage src={p.images?.[0]} alt={p.title} icon={p.category_icon} /></span>
                          <span className="ss-meta">
                            <span className="ss-title">{p.title}</span>
                            <span className="ss-sub">{p.category_name || 'Product'}</span>
                          </span>
                          <span className="ss-price">{naira(p.price)}</span>
                        </AppLink>
                      ))}
                      <AppLink href={`/search?q=${encodeURIComponent(suggestFor || searchQ.trim())}`} className="ss-all">
                        <Search size={15} /> See all results
                      </AppLink>
                    </>
                  ) : suggestFor ? (
                    <>
                      <div className="ss-empty">No item matches “{suggestFor}” right now.</div>
                      <AppLink href={`/request-item?name=${encodeURIComponent(suggestFor)}`} className="ss-req">
                        <Package size={16} />
                        <span className="ss-meta">
                          <span className="ss-title">Request “{suggestFor}”</span>
                          <span className="ss-sub">Tell us and we will look for it. We notify you when it is available.</span>
                        </span>
                        <ChevronRight size={16} />
                      </AppLink>
                    </>
                  ) : (
                    <div className="ss-empty">Searching…</div>
                  )}
                </div>
              )}
            </form>
            <div className="header-actions">
              <AppLink href="/wishlist" className="header-pill hide-mobile" ariaLabel="Wishlist">
                <Heart size={18} /><span className="pill-label">Wishlist</span>
                {wishlist.length > 0 && <em className="cart-badge">{wishlist.length > 99 ? '99+' : wishlist.length}</em>}
              </AppLink>
              <span id="cart-target" className="cart-target">
                <AppLink href="/cart" className="header-pill header-cart" ariaLabel="Cart">
                  <ShoppingCart size={18} /><span className="pill-label">Cart</span>
                  {cartCount > 0 && <em className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</em>}
                </AppLink>
              </span>
              {user ? (
                <AppLink href="/account" className="header-pill header-account" ariaLabel="Your account">
                  <AvatarImage src={user.picture} name={user.name} size={28} />
                  <span className="pill-label">Account</span>
                </AppLink>
              ) : (
                <button type="button" className="header-pill" onClick={() => openAuth('login')} disabled={!authReady}>
                  <UserRound size={19} /><span className="pill-label">Sign in</span>
                </button>
              )}
            </div>
          </div>
          <nav className="cat-chips" aria-label="Departments">
            <div className="container cat-chips-inner">
              <AppLink href="/search" className={`dept-chip${path === '/search' && !query.get('flash') && !query.get('new') ? ' on' : ''}`}>All Deals</AppLink>
              {categories.map((c) => (
                <AppLink key={c.id} href={`/category/${c.slug}`} className={`dept-chip${path === `/category/${c.slug}` ? ' on' : ''}`}>{c.name}</AppLink>
              ))}
            </div>
          </nav>
        </header>

        {menuOpen && (
          <div className="menu-backdrop" role="presentation" onClick={() => setMenuOpen(false)}>
            <aside className="menu-drawer" role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
              <div className="menu-head">
                <strong>Menu</strong>
                <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
              </div>
              <div className="menu-scroll">
                <AppLink href="/wishlist" className="menu-link">
                  <Heart size={19} /> Wishlist
                  {wishlist.length > 0 && <span className="menu-count">{wishlist.length}</span>}
                </AppLink>
                {categories.length > 0 && (
                  <>
                    <div className="menu-label"><span>Our categories</span><AppLink href="/categories">See all</AppLink></div>
                    {categories.map((c) => (
                      <AppLink key={c.id} href={`/category/${c.slug}`} className="menu-link">
                        <CategoryIcon name={c.icon} size={19} /> {c.name}
                      </AppLink>
                    ))}
                  </>
                )}
                <div className="menu-label"><span>More</span></div>
                <AppLink href="/search?flash=1" className="menu-link"><TimerReset size={19} /> Flash Sales</AppLink>
                <AppLink href="/search?new=1" className="menu-link"><ShoppingBag size={19} /> New Arrivals</AppLink>
                <AppLink href="/vouchers" className="menu-link"><Ticket size={19} /> Vouchers</AppLink>
                <AppLink href="/orders" className="menu-link"><Package size={19} /> Track my order</AppLink>
                <AppLink href="/help" className="menu-link"><ShieldCheck size={19} /> Help &amp; support</AppLink>
                <AppLink href="/request-item" className="menu-link"><Package size={19} /> Request an item</AppLink>
                <AppLink href="/vendor" className="menu-link"><Store size={19} /> Vendor dashboard</AppLink>
                {user?.role === 'admin' && <AppLink href="/admin" className="menu-link"><ShieldCheck size={19} /> Admin dashboard</AppLink>}
                <div className="menu-foot">
                  {user ? (
                    <AppLink href="/account" className="btn btn-primary btn-block">Go to my account</AppLink>
                  ) : (
                    <button type="button" className="btn btn-primary btn-block" onClick={() => { setMenuOpen(false); openAuth('login'); }}>
                      Sign in or create account
                    </button>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}

        <main className="site-main">
          <div key={route} className="page-enter">{page}</div>
        </main>

        <footer className="site-footer">
          <div className="container footer-grid">
            <div className="footer-brand">
              <div className="footer-logo"><img src="/omniseller-logo.png?v=2" alt="Omniseller" /></div>
              <p>The biggest Marketplace in Portharcourt City.</p>
              <span className="footer-note">Prices are in Nigerian naira (₦).</span>
              <div className="footer-socials">
                <h4>Connect with us</h4>
                <p>Join our socials for new arrivals and deals.</p>
                <div className="footer-social-links">
                  {socials.whatsapp && <a href={socials.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp Channel</a>}
                  {socials.instagram && <a href={socials.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}
                  {socials.tiktok && <a href={socials.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a>}
                  {socials.facebook && <a href={socials.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>}
                  {socials.x && <a href={socials.x} target="_blank" rel="noopener noreferrer">X</a>}
                </div>
              </div>
            </div>
            <div>
              <h4>Shop</h4>
              <ul>
                {categories.slice(0, 6).map((c) => (
                  <li key={c.id}><AppLink href={`/category/${c.slug}`}>{c.name}</AppLink></li>
                ))}
                <li><AppLink href="/categories">All categories</AppLink></li>
              </ul>
            </div>
            <div>
              <h4>Your account</h4>
              <ul>
                <li><AppLink href="/orders">Track an order</AppLink></li>
                <li><AppLink href="/wishlist">Wishlist</AppLink></li>
                <li><AppLink href="/reviews">Review a pickup</AppLink></li>
                <li><AppLink href="/vouchers">Vouchers</AppLink></li>
                <li><AppLink href="/help">Help</AppLink></li>
              </ul>
            </div>
            <div>
              <h4>Pickup points</h4>
              <ul className="footer-plain">
                <li><strong>UNIPORT PICKUP</strong><br />FreshX Services Laundry Shop, Ground floor, Block A, Mandela Hostel, UNIPORT<br /><em>Mon–Fri 10am–6pm · Sat 10am–4pm</em></li>
                <li><strong>CHOBA PICKUP</strong><br />Bahamas Estate, Choba<br /><em>Fri 9am–4pm · Sat 10am–3pm</em></li>
              </ul>
              <AppLink href="/vendor" className="footer-vendor">Vendor dashboard <ChevronRight size={14} /></AppLink>
            </div>
          </div>
          <div className="container footer-bottom">
            <span>© {new Date().getFullYear()} Omniseller. All rights reserved.</span>
            <span>Pickup at UNIPORT and CHOBA. Delivery within Port Harcourt.</span>
          </div>
        </footer>

        <nav className="bottom-nav" aria-label="Quick navigation">
          <AppLink href="/" className={path === '/' ? 'active' : ''}>
            <House size={21} /><span>Home</span>
          </AppLink>
          <AppLink href="/categories" className={categoriesActive ? 'active' : ''}>
            <LayoutGrid size={21} /><span>Categories</span>
          </AppLink>
          <AppLink href="/cart" className={path === '/cart' ? 'active' : ''}>
            <span className="bn-icon"><ShoppingCart size={21} />{cartCount > 0 && <span className="count-dot count-orange">{cartCount > 99 ? '99+' : cartCount}</span>}</span>
            <span>Cart</span>
          </AppLink>
          <AppLink href="/orders" className={ordersActive ? 'active' : ''}>
            <Package size={21} /><span>Orders</span>
          </AppLink>
          <AppLink href="/account" className={accountActive ? 'active' : ''}>
            <UserRound size={21} /><span>Account</span>
          </AppLink>
        </nav>

        <Modal
          open={auth.open}
          onClose={() => setAuth((a) => ({ ...a, open: false }))}
          title={auth.mode === 'login' ? 'Sign in to Omniseller' : 'Create your account'}
        >
          <AuthForm
            mode={auth.mode}
            onModeChange={(mode) => setAuth((a) => ({ ...a, mode }))}
            next={auth.next || (path === '/login' ? '/' : route)}
            onSuccess={handleAuthed}
            onForgot={() => {
              setAuth((a) => ({ ...a, open: false }));
              navigate('/forgot-password');
            }}
            showHeading={false}
          />
        </Modal>

        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.tone}`}>{t.message}</div>
          ))}
        </div>
      </div>
    </StoreContext.Provider>
  );
}
