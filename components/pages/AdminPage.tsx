'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Ban, Boxes, CircleAlert, CircleCheck, Clock, CreditCard, FileSpreadsheet, FileText, Image as ImageIcon, Inbox, LayoutDashboard, LayoutGrid, MapPin, MessageSquareText, Package, Palette, Pencil, Plus, ReceiptText, RefreshCw, Search, Settings, ShieldCheck, Store, Ticket, Trash2, Truck, Users,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, AvatarImage, EmptyState, ProductImage, Spinner, StatusPill } from '../ui';
import { BannerModal, CategoryModal, DeliveryModal, PickupModal, ProductModal, VoucherModal } from './AdminModals';
import { NEXT_STATUSES, formatDate, formatDateTime, formatTime, naira, pickupHours } from '@/lib/format';
import { THEMES } from '@/lib/themes';
import type { Banner, Category, DeliveryLocation, Order, PickupPoint, Product, Review, Voucher } from '@/lib/types';
import { VENDOR_COMMISSION_RATE } from '@/lib/fees';

type Stats = {
  sales: number; onlineSales: number; testSales: number; paidOrders: number; avgOrderValue: number; discountsGiven: number; voucherOrders: number;
  totalOrders: number; pendingOrders: number; confirmedOrders: number; readyOrders: number; collectedOrders: number; cancelledOrders: number; refundedOrders: number;
  unitsSold: number; unitsCollected: number; unitsAwaitingPickup: number;
  tracking: { status: string; orders: number; units: number }[];
  customers: number; vendors: number; pendingVendors: number;
  liveProducts: number; totalProducts: number; pendingProducts: number; lowStock: number; outOfStock: number; stockUnits: number;
  totalReviews: number; avgRating: number;
  salesByDay: { date: string; label: string; sales: number; orders: number }[];
  ordersByStatus: { status: string; n: number }[];
  topProducts: { title: string; qty: number; revenue: number }[];
  recentOrders: Order[];
};

const REPORT_PRESETS: { id: string; label: string }[] = [
  { id: 'this-month', label: 'This month' },
  { id: '30d', label: 'Last 30 days' },
  { id: '60d', label: 'Last 60 days' },
  { id: '6m', label: 'Last 6 months' },
  { id: '9m', label: 'Last 9 months' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'custom', label: 'Custom dates' },
];

function dayStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function presetDates(id: string): { from: string; to: string } {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from = new Date(to);
  if (id === 'this-month') from.setTime(new Date(to.getFullYear(), to.getMonth(), 1).getTime());
  else if (id === '60d') from.setDate(from.getDate() - 59);
  else if (id === '6m') from.setMonth(from.getMonth() - 6);
  else if (id === '9m') from.setMonth(from.getMonth() - 9);
  else if (id === '12m') from.setMonth(from.getMonth() - 12);
  else from.setDate(from.getDate() - 29);
  return { from: dayStr(from), to: dayStr(to) };
}
type AdminCustomer = { id: number; name: string; email: string; phone: string | null; picture: string | null; active: number; created_at: string; order_count: number; spend: number; last_order: string | null };
type AdminVendor = { id: number; name: string; email: string; phone: string | null; active: number; vendor_status: 'pending' | 'approved' | 'rejected' | null; created_at: string; product_count: number; pending_count: number; live_count: number; order_count: number; revenue: number; store_name?: string | null; vendor_full_name?: string | null; vendor_phone?: string | null; nin?: string | null; nin_status?: string | null; id_document?: string | null; vendor_selfie?: string | null; bank_name?: string | null; bank_account_name?: string | null; bank_account_no?: string | null; vendor_city?: string | null; vendor_address?: string | null; vendor_type?: string | null; vendor_cac?: string | null; vendor_fee_paid?: number | null; role?: string };
type AdminReview = Review & { product_title: string; product_slug: string };
type AdminEmailItem = { email: string; source: 'built-in' | 'environment' | 'added'; added_by?: string | null; created_at?: string };
type AdminItemRequest = { id: number; user_id: number | null; name: string; email: string; phone: string | null; title: string; details: string; budget: number | null; notify_email: number; notify_browser: number; status: 'open' | 'available' | 'closed'; admin_note: string | null; notified_at: string | null; created_at: string };

type ModalState =
  | { type: 'product'; item: Product | null }
  | { type: 'category'; item: Category | null }
  | { type: 'banner'; item: Banner | null }
  | { type: 'voucher'; item: Voucher | null }
  | { type: 'pickup'; item: PickupPoint | null }
  | { type: 'delivery'; item: DeliveryLocation | null }
  | null;

const TABS: { id: string; label: string; icon: React.ComponentType<{ size?: number | string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Boxes },
  { id: 'categories', label: 'Categories', icon: LayoutGrid },
  { id: 'banners', label: 'Banners', icon: ImageIcon },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'vouchers', label: 'Vouchers', icon: Ticket },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'vendors', label: 'Vendors', icon: Store },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'admins', label: 'Admins', icon: ShieldCheck },
  { id: 'reviews', label: 'Reviews', icon: MessageSquareText },
  { id: 'pickup', label: 'Pickup points', icon: MapPin },
  { id: 'delivery', label: 'Delivery', icon: Truck },
  { id: 'requests', label: 'Item requests', icon: Inbox },
  { id: 'settings', label: 'Data & keys', icon: Settings },
];

function payLabel(status: string): string {
  if (status === 'paid') return 'Paid';
  if (status === 'test') return 'Test payment';
  if (status === 'refunded') return 'Refunded';
  if (status === 'failed') return 'Payment failed';
  return 'Payment pending';
}

function payTone(status: string): string {
  if (status === 'paid') return 'pay-paid';
  if (status === 'test') return 'pay-test';
  if (status === 'pending') return 'pay-pending';
  if (status === 'failed') return 'pay-failed';
  return 'pay-refunded';
}

function AdminOrderRow({ order, onUpdated }: { order: Order; onUpdated: () => void }) {
  const { toast } = useStore();
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const options = NEXT_STATUSES[order.status] || [];

  async function update() {
    if (!next) return;
    if ((next === 'Cancelled' || next === 'Refunded') && !window.confirm(`Mark ${order.order_ref} as ${next}? ${next === 'Cancelled' ? 'Reserved stock and voucher use will be released.' : 'This records the refund on the order.'}`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not update the order.', 'error');
        return;
      }
      toast(`${order.order_ref} moved to “${next}”.`);
      setNext('');
      onUpdated();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="admin-order-row">
      <div className="admin-order-head">
        <div>
          <strong>{order.order_ref}</strong>
          <span>{formatDate(order.created_at)} · {order.customer_name} · {order.customer_phone}</span>
        </div>
        <div className="order-badges">
          <StatusPill status={order.status} />
          <span className={`pay-chip ${payTone(order.payment_status)}`}>{payLabel(order.payment_status)}</span>
        </div>
      </div>
      <div className="admin-order-body">
        <div className="admin-order-items">
          {(order.items || []).map((i) => (
            <div key={i.id} className="admin-order-item">
              <span className="mini-cart-thumb"><ProductImage src={i.image} alt={i.title} /></span>
              <span>{i.title} {[i.size, i.color].filter(Boolean).length ? `(${[i.size, i.color].filter(Boolean).join(', ')})` : ''} × {i.qty}</span>
              <strong>{naira(i.price * i.qty)}</strong>
            </div>
          ))}
        </div>
        <div className="admin-order-meta">
          {order.fulfilment === 'delivery' ? (
            <span>Delivery: <strong>{order.delivery_location}</strong> · {order.delivery_address} · fee {naira(order.delivery_fee || 0)}</span>
          ) : (
            <span>Pickup: <strong>{order.pickup_name}</strong></span>
          )}
          <span>Customer: {order.customer_email}</span>
          <span>Total: <strong>{naira(order.total)}</strong>{order.discount > 0 ? ` (voucher ${order.voucher_code}, −${naira(order.discount)})` : ''}</span>
          <span>Order code: <strong>{order.order_code}</strong></span>
        </div>
      </div>
      <div className="admin-order-actions">
        {options.length > 0 ? (
          <>
            <select value={next} onChange={(e) => setNext(e.target.value)} aria-label={`Next status for ${order.order_ref}`}>
              <option value="">Move order to…</option>
              {options.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button type="button" className="btn btn-dark btn-sm" disabled={!next || busy} onClick={update}>{busy ? <Spinner size={15} /> : <ArrowRight size={15} />} Update</button>
          </>
        ) : (
          <span className="muted small">Final status. No more steps.</span>
        )}
        <details className="admin-order-history">
          <summary>History ({(order.events || []).length})</summary>
          <div>
            {(order.events || []).map((ev) => (
              <p key={ev.id}><strong>{ev.status}</strong> · {formatDateTime(ev.created_at)}<br /><span>{ev.note}</span></p>
            ))}
          </div>
        </details>
      </div>
    </article>
  );
}

export default function AdminPage() {
  const { user, authReady, refreshUser, refreshConfig, theme, config, toast, bump, categories: storeCategories, refreshCategories, logout } = useStore();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [vendors, setVendors] = useState<AdminVendor[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [admins, setAdmins] = useState<AdminEmailItem[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryLocation[]>([]);
  const [itemRequests, setItemRequests] = useState<AdminItemRequest[]>([]);
  const [socials, setSocials] = useState({ whatsapp: '', instagram: '', tiktok: '', facebook: '', x: '' });
  const [socialsBusy, setSocialsBusy] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [pickups, setPickups] = useState<PickupPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [themeBusy, setThemeBusy] = useState('');
  const [reportPreset, setReportPreset] = useState('30d');
  const [reportFrom, setReportFrom] = useState(() => presetDates('30d').from);
  const [reportTo, setReportTo] = useState(() => presetDates('30d').to);
  const [reportBusy, setReportBusy] = useState('');
  const [reportError, setReportError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const urls = [
        '/api/admin/stats', '/api/products?all=1&limit=200', '/api/categories?all=1', '/api/banners?all=1', '/api/vouchers?all=1',
        '/api/admin/orders', '/api/admin/vendors', '/api/admin/customers', '/api/admin/reviews', '/api/pickup-points?all=1',
        '/api/admin/admins', '/api/delivery-locations?all=1', '/api/item-requests?all=1', '/api/socials',
      ];
      const responses = await Promise.all(urls.map((u) => fetch(u, { cache: 'no-store' }).then(async (r) => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) }))));
      if (responses.some((r) => !r.ok)) {
        const bad = responses.find((r) => !r.ok);
        throw new Error(bad?.data?.error || 'We could not load the admin data.');
      }
      const [s, p, c, b, v, o, ve, cu, re, pk, ad, dl, ir, so] = responses.map((r) => r.data);
      setStats(s);
      setProducts(p.products || []);
      setCategories(c.categories || []);
      setBanners(b.banners || []);
      setVouchers(v.vouchers || []);
      setOrders(o.orders || []);
      setVendors(ve.vendors || []);
      setCustomers(cu.customers || []);
      setReviews(re.reviews || []);
      setPickups(pk.points || []);
      setAdmins(ad.admins || []);
      setDeliveries(dl.locations || []);
      setItemRequests(ir.requests || []);
      setSocials({ whatsapp: '', instagram: '', tiktok: '', facebook: '', x: '', ...(so.links || {}) });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'We could not load the admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') loadAll();
  }, [user, loadAll]);

  // A signed-in customer whose email an admin added can open /admin and get in right away.
  useEffect(() => {
    if (!authReady) return;
    if (!user || user.role === 'admin') {
      setRoleChecked(true);
      return;
    }
    let cancelled = false;
    refreshUser().finally(() => {
      if (!cancelled) setRoleChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, refreshUser]);

  async function addAdmin(e: React.FormEvent) {
    e.preventDefault();
    const email = newAdminEmail.trim().toLowerCase();
    if (!email) return;
    setAdminBusy(true);
    try {
      const res = await fetch('/api/admin/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not add that admin.', 'error');
        return;
      }
      setAdmins(data.admins || []);
      setNewAdminEmail('');
      toast(data.message || `${email} is now an admin.`);
      bump();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setAdminBusy(false);
    }
  }

  function choosePreset(id: string) {
    setReportPreset(id);
    if (id !== 'custom') {
      const range = presetDates(id);
      setReportFrom(range.from);
      setReportTo(range.to);
    }
    setReportError('');
  }

  async function downloadReport(format: 'pdf' | 'xlsx') {
    setReportError('');
    if (!reportFrom || !reportTo) {
      setReportError('Choose a start date and an end date.');
      return;
    }
    if (reportFrom > reportTo) {
      setReportError('The start date must be before the end date.');
      return;
    }
    setReportBusy(format);
    try {
      const res = await fetch(`/api/admin/reports?format=${format}&from=${reportFrom}&to=${reportTo}`, { cache: 'no-store' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setReportError(data.error || 'We could not build that report. Please try again.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omniseller-report-${reportFrom}-to-${reportTo}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`${format === 'pdf' ? 'PDF' : 'Excel'} report downloaded for ${reportFrom} to ${reportTo}.`);
    } catch {
      setReportError('We could not reach the server. Check your connection and try again.');
    } finally {
      setReportBusy('');
    }
  }

  async function reviewVendor(v: AdminVendor, action: 'approve' | 'reject') {
    const word = action === 'approve' ? 'Approve' : 'Reject';
    if (!window.confirm(`${word} ${v.name}? ${action === 'approve' ? 'They can list goods right away.' : 'They will not be able to list goods.'}`)) return;
    setBusyId(`vendor-${v.id}`);
    try {
      const res = await fetch(`/api/admin/vendors/${v.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not update this vendor.', 'error');
        return;
      }
      toast(data.message || `${v.name} updated.`);
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function removeAdmin(email: string) {
    if (!window.confirm(`Remove ${email} as an admin? Their account goes back to a customer account.`)) return;
    setAdminBusy(true);
    try {
      const res = await fetch(`/api/admin/admins/${encodeURIComponent(email)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not remove that admin.', 'error');
        return;
      }
      setAdmins(data.admins || []);
      toast(data.message || `${email} is no longer an admin.`);
      bump();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setAdminBusy(false);
    }
  }

  async function afterChange() {
    bump();
    await loadAll();
  }

  async function updateItemRequest(id: number, action: 'available' | 'closed' | 'open') {
    let note = '';
    if (action === 'available') {
      const answer = window.prompt('Add a short note for the customer (optional).', '');
      if (answer === null) return;
      note = answer;
    }
    setBusyId(`req-${id}`);
    try {
      const res = await fetch(`/api/item-requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not update this request.', 'error');
        return;
      }
      toast(action === 'available' ? data.emailed ? 'Marked as available. The customer was emailed.' : 'Marked as available.' : 'Request updated.');
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function deleteItemRequest(id: number) {
    if (!window.confirm('Delete this item request?')) return;
    setBusyId(`req-${id}`);
    try {
      const res = await fetch(`/api/item-requests/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not delete this request.', 'error');
        return;
      }
      toast('Item request deleted.');
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function saveSocials(e: React.FormEvent) {
    e.preventDefault();
    setSocialsBusy(true);
    try {
      const res = await fetch('/api/socials', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(socials) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not save the social links.', 'error');
        return;
      }
      setSocials({ whatsapp: '', instagram: '', tiktok: '', facebook: '', x: '', ...(data.links || {}) });
      toast('Social links saved.');
      bump();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setSocialsBusy(false);
    }
  }

  async function switchTheme(id: string) {
    if (id === theme) return;
    setThemeBusy(id);
    try {
      const res = await fetch('/api/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not switch the theme.', 'error');
        return;
      }
      await refreshConfig();
      bump();
      toast(`Storefront theme switched to ${THEMES.find((t) => t.id === id)?.name || id}.`);
      setTab('themes');
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setThemeBusy('');
    }
  }

  async function quickProduct(id: number, body: Record<string, unknown>, message: string) {
    setBusyId(`product-${id}`);
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not update the product.', 'error');
        return;
      }
      toast(message);
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function approveProduct(p: Product) {
    await quickProduct(p.id, { status: 'approved' }, `“${p.title}” is now live.`);
  }

  async function rejectProduct(p: Product) {
    const reason = window.prompt(`Why is “${p.title}” being rejected? The vendor will see this.`, 'Please add clearer photos and more detail in the description.');
    if (reason === null) return;
    await quickProduct(p.id, { status: 'rejected', reject_reason: reason.trim() || 'This listing needs changes before it can go live.' }, `“${p.title}” was rejected and the vendor can edit it.`);
  }

  async function removeProduct(p: Product) {
    if (!window.confirm(`Delete “${p.title}”? Existing orders keep their item details, but the product page and its reviews are removed.`)) return;
    setBusyId(`product-${p.id}`);
    try {
      const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not delete the product.', 'error');
        return;
      }
      toast('Product deleted.');
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function deleteRow(url: string, message: string, idKey: string) {
    setBusyId(idKey);
    try {
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not delete this item.', 'error');
        return;
      }
      toast(message);
      if (url.startsWith('/api/categories')) await refreshCategories();
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  async function toggleUser(id: number, active: boolean, name: string, kind: 'customer' | 'vendor') {
    if (active && !window.confirm(`${active ? 'Reactivate' : 'Suspend'} ${name}? ${active ? '' : 'They will be signed out and cannot sign in.'}`)) return;
    if (!active && !window.confirm(`Reactivate ${name}?`)) return;
    setBusyId(`user-${id}`);
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !active }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not update this account.', 'error');
        return;
      }
      toast(`${name} is now ${!active ? 'active' : 'suspended'}.`);
      await afterChange();
    } catch {
      toast('We could not reach the server.', 'error');
    } finally {
      setBusyId('');
    }
  }

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productFilter === 'approved' && p.status !== 'approved') return false;
      if (productFilter === 'pending' && p.status !== 'pending') return false;
      if (productFilter === 'rejected' && p.status !== 'rejected') return false;
      if (q && !`${p.title} ${p.category_name || ''} ${p.vendor_name || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, productSearch, productFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (q && !`${o.order_ref} ${o.customer_name} ${o.customer_email} ${o.customer_phone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, orderSearch, orderFilter]);

  if (!authReady) return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 260 }} /></div>;

  if (!user) {
    return (
      <div className="container page-pad">
        <div className="page-head center">
          <span className="eyebrow">Staff only</span>
          <h1>Admin sign-in</h1>
          <p>Use the admin account. Admin accounts are created from the server settings on first start and cannot be self-registered.</p>
        </div>
        <div className="account-auth-card" data-reveal>
          <AuthForm mode={authMode} onModeChange={setAuthMode} next="/admin" showHeading={false} onSuccess={async (u) => { await refreshUser(); bump(); toast(u.role === 'admin' ? 'Signed in to the admin dashboard.' : 'That account does not have admin access.', u.role === 'admin' ? 'ok' : 'error'); }} />
        </div>
      </div>
    );
  }

  if (user.role !== 'admin' && !roleChecked) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 260 }} /></div>;
  }

  if (user.role !== 'admin') {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<ShieldCheck size={30} />}
          title="Admin access only"
          text={`You are signed in as ${user.email}, which is a ${user.role} account. Admin tools need an admin account. If an admin added your email, sign out and sign in again, or refresh this page.`}
          action={<div className="inline-actions"><AppLink href="/account" className="btn btn-primary">Go to your account</AppLink><button type="button" className="btn btn-outline" onClick={logout}>Sign out</button></div>}
        />
      </div>
    );
  }

  const maxSales = Math.max(1, ...(stats?.salesByDay || []).map((d) => d.sales));

  return (
    <div className="container page-pad admin-page">
      <div className="dash-head" data-reveal>
        <div>
          <span className="eyebrow">Admin dashboard</span>
          <h1>Store control room</h1>
          <p>Manage the catalogue, themes, vouchers, orders and people. Changes to the storefront are live as soon as you save them.</p>
        </div>
        <div className="dash-head-actions">
          <button type="button" className="btn btn-outline" onClick={loadAll} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh</button>
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'product', item: null })}><Plus size={17} /> Add product</button>
        </div>
      </div>

      {loadError && <div style={{ marginBottom: 14 }}><Alert tone="error">{loadError}</Alert></div>}

      <div className="dash-tabs admin-tabs">
        {TABS.map((t) => {
          const Icon = t.icon;
          return <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><Icon size={16} /> {t.label}</button>;
        })}
      </div>

      {loading && !stats ? (
        <div className="sk sk-line" style={{ height: 280 }} />
      ) : (
        <div className="dash-body">
          {/* ── Overview ─────────────────────────────────────────── */}
          {tab === 'overview' && stats && (
            <>
              <div className="stat-grid">
                <div className="stat-card"><span className="stat-icon orange"><ReceiptText size={20} /></span><div><small>Total sales (money made)</small><strong>{naira(stats.sales)}</strong><em>{stats.paidOrders} paid {stats.paidOrders === 1 ? 'order' : 'orders'} · {naira(stats.discountsGiven)} discounts{stats.testSales > 0 ? ` · includes ${naira(stats.testSales)} test payments` : ''}</em></div></div>
                <div className="stat-card"><span className="stat-icon gold"><CreditCard size={20} /></span><div><small>Average order value</small><strong>{naira(stats.avgOrderValue)}</strong><em>{naira(stats.onlineSales)} paid online · {naira(stats.testSales)} test</em></div></div>
                <div className="stat-card"><span className="stat-icon gold"><Clock size={20} /></span><div><small>Orders to watch</small><strong>{stats.pendingOrders + stats.confirmedOrders + stats.readyOrders}</strong><em>{stats.pendingOrders} new · {stats.confirmedOrders} confirmed · {stats.readyOrders} ready</em></div></div>
                <div className="stat-card"><span className="stat-icon green"><Package size={20} /></span><div><small>Items waiting for pickup</small><strong>{stats.unitsAwaitingPickup}</strong><em>{stats.unitsCollected} collected · {stats.unitsSold} sold in paid orders</em></div></div>
                <div className="stat-card"><span className="stat-icon dark"><Users size={20} /></span><div><small>Customers</small><strong>{stats.customers}</strong><em>{stats.vendors} vendor {stats.vendors === 1 ? 'account' : 'accounts'} · {stats.pendingVendors} waiting</em></div></div>
                <div className="stat-card"><span className="stat-icon dark"><Boxes size={20} /></span><div><small>Products</small><strong>{stats.totalProducts}</strong><em>{stats.liveProducts} live · {stats.lowStock} low stock · {stats.outOfStock} out of stock</em></div></div>
                <div className="stat-card"><span className="stat-icon orange"><Package size={20} /></span><div><small>Units in stock</small><strong>{stats.stockUnits}</strong><em>Across {stats.liveProducts} live {stats.liveProducts === 1 ? 'product' : 'products'}</em></div></div>
                <div className="stat-card"><span className="stat-icon green"><MessageSquareText size={20} /></span><div><small>Reviews</small><strong>{stats.totalReviews}</strong><em>Average {stats.avgRating} out of 5</em></div></div>
              </div>

              <div className="overview-mini">
                <button type="button" onClick={() => { setTab('products'); setProductFilter('pending'); }}><strong>{stats.pendingProducts}</strong><span>Listings waiting for approval</span></button>
                <button type="button" onClick={() => { setTab('vendors'); }}><strong>{stats.pendingVendors}</strong><span>Vendor applications waiting</span></button>
                <button type="button" onClick={() => { setTab('products'); setProductFilter('approved'); }}><strong>{stats.lowStock}</strong><span>Products with 3 or fewer in stock</span></button>
                <button type="button" onClick={() => { setTab('orders'); }}><strong>{stats.readyOrders}</strong><span>Orders ready for pickup</span></button>
                <button type="button" onClick={() => { setTab('reviews'); }}><strong>{stats.totalReviews}</strong><span>Product reviews</span></button>
              </div>

              <section className="panel report-panel" data-reveal>
                <div className="panel-head"><div><h2>Download reports (PDF and Excel)</h2><p>Pick any period: a month, 60 days, 6 months, 9 months, 12 months or your own dates. The file shows money made, orders, goods tracking, top products, stock and customers.</p></div></div>
                <div className="report-controls">
                  <div className="report-presets" role="group" aria-label="Report period">
                    {REPORT_PRESETS.map((p) => (
                      <button key={p.id} type="button" className={`dept-chip${reportPreset === p.id ? ' on' : ''}`} onClick={() => choosePreset(p.id)}>{p.label}</button>
                    ))}
                  </div>
                  <div className="report-dates">
                    <label className="field"><span>From</span><input type="date" value={reportFrom} max={reportTo || undefined} onChange={(e) => { setReportFrom(e.target.value); setReportPreset('custom'); setReportError(''); }} /></label>
                    <label className="field"><span>To</span><input type="date" value={reportTo} min={reportFrom || undefined} onChange={(e) => { setReportTo(e.target.value); setReportPreset('custom'); setReportError(''); }} /></label>
                    <button type="button" className="btn btn-primary" disabled={reportBusy !== ''} onClick={() => downloadReport('pdf')}><FileText size={16} /> {reportBusy === 'pdf' ? 'Building PDF…' : 'Download PDF'}</button>
                    <button type="button" className="btn btn-dark" disabled={reportBusy !== ''} onClick={() => downloadReport('xlsx')}><FileSpreadsheet size={16} /> {reportBusy === 'xlsx' ? 'Building Excel…' : 'Download Excel'}</button>
                  </div>
                  {reportError && <Alert tone="error">{reportError}</Alert>}
                </div>
              </section>

              <section className="panel" data-reveal>
                <div className="panel-head"><div><h2>Goods tracking</h2><p>All orders and units by stage, from placement to pickup. Cancelled and refunded orders show at the end.</p></div><button type="button" className="text-link plain" onClick={() => setTab('orders')}>Manage orders <ArrowRight size={15} /></button></div>
                <div className="track-grid">
                  {stats.tracking.map((t) => (
                    <div key={t.status} className="track-card">
                      <StatusPill status={t.status as Order['status']} />
                      <strong>{t.orders}</strong>
                      <span>{t.orders === 1 ? 'order' : 'orders'}</span>
                      <small>{t.units} {t.units === 1 ? 'unit' : 'units'}</small>
                    </div>
                  ))}
                </div>
                <p className="summary-help">{stats.collectedOrders} orders collected · {stats.cancelledOrders} cancelled · {stats.refundedOrders} refunded · {stats.voucherOrders} orders used a voucher.</p>
              </section>

              <div className="dash-two-col">
                <section className="panel" data-reveal>
                  <div className="panel-head"><div><h2>Sales over the last 7 days</h2><p>Paid and test-paid orders that were not cancelled or refunded.</p></div></div>
                  <div className="bar-chart">
                    {stats.salesByDay.map((d) => (
                      <div className="bar-col" key={d.date} title={`${d.date}: ${naira(d.sales)} from ${d.orders} orders`}>
                        <span className="bar-value">{d.sales > 0 ? naira(d.sales) : ''}</span>
                        <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(3, Math.round((d.sales / maxSales) * 100))}%` }} /></div>
                        <span className="bar-label">{d.label}</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="panel" data-reveal>
                  <div className="panel-head"><h2>Top products by sales</h2></div>
                  {stats.topProducts.length === 0 ? (
                    <p className="muted">No paid orders yet. Once customers place orders, your best sellers will appear here.</p>
                  ) : (
                    <div className="top-list">
                      {stats.topProducts.map((t, i) => (
                        <div key={t.title}><span className="top-rank">{i + 1}</span><div><strong>{t.title}</strong><small>{t.qty} sold</small></div><strong>{naira(t.revenue)}</strong></div>
                      ))}
                    </div>
                  )}
                  <div className="status-breakdown">
                    {stats.ordersByStatus.map((s) => <span key={s.status}><StatusPill status={s.status} /> {s.n}</span>)}
                  </div>
                </section>
              </div>

              <section className="panel" data-reveal>
                <div className="panel-head"><div><h2>Recent orders</h2></div><button type="button" className="text-link plain" onClick={() => setTab('orders')}>Manage all orders <ArrowRight size={15} /></button></div>
                {stats.recentOrders.length === 0 ? (
                  <p className="muted">No orders yet. New orders will appear here.</p>
                ) : (
                  <div className="recent-orders">
                    {stats.recentOrders.map((o) => (
                      <div key={o.id} className="recent-order-row">
                        <div><strong>{o.order_ref}</strong><small>{o.customer_name} · {formatDate(o.created_at)}</small></div>
                        <span>{o.pickup_name}</span>
                        <StatusPill status={o.status} />
                        <span className={`pay-chip ${payTone(o.payment_status)}`}>{payLabel(o.payment_status)}</span>
                        <strong>{naira(o.total)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ── Products ─────────────────────────────────────────── */}
          {tab === 'products' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Products</h2><p>Edit prices, stock and flags. Changes are live in the store as soon as you save.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'product', item: null })}><Plus size={16} /> Add product</button>
              </div>
              <div className="table-toolbar">
                <div className="input-icon"><Search size={16} /><input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products, category or vendor" aria-label="Search products" /></div>
                <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} aria-label="Filter products">
                  <option value="all">All listings ({products.length})</option>
                  <option value="approved">Approved ({products.filter((p) => p.status === 'approved').length})</option>
                  <option value="pending">Pending approval ({products.filter((p) => p.status === 'pending').length})</option>
                  <option value="rejected">Rejected ({products.filter((p) => p.status === 'rejected').length})</option>
                </select>
              </div>
              {filteredProducts.length === 0 ? (
                <div className="table-empty">No products match this view.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {filteredProducts.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="table-product">
                              <span className="table-thumb"><ProductImage src={p.images?.[0]} alt={p.title} /></span>
                              <div>
                                <strong>{p.title}</strong>
                                <small>{p.review_count ? `${p.rating} / 5 · ${p.review_count} reviews` : 'No reviews'} {p.vendor_name ? `· Vendor: ${p.vendor_name}` : ''}</small>
                                <div className="flag-row">
                                  {p.is_flash ? <span className="mini-flag">Flash</span> : null}
                                  {p.is_top ? <span className="mini-flag">Top</span> : null}
                                  {p.is_new ? <span className="mini-flag">New</span> : null}
                                  {p.compare_at_price ? <span className="mini-flag sale">Was {naira(p.compare_at_price)}</span> : null}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>{p.category_name}</td>
                          <td>{naira(p.price)}</td>
                          <td>{p.stock}</td>
                          <td>
                            <span className={`prod-pill ${p.status === 'approved' ? 'prod-live' : p.status === 'pending' ? 'prod-pending' : 'prod-rejected'}`}>{p.status === 'approved' ? 'Approved' : p.status === 'pending' ? 'Pending' : 'Rejected'}</span>
                            {p.status === 'rejected' && p.reject_reason && <small className="reject-reason">{p.reject_reason}</small>}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'product', item: p })}><Pencil size={14} /> Edit</button>
                              {p.status !== 'approved' && <button type="button" className="btn btn-dark btn-xs" disabled={busyId === `product-${p.id}`} onClick={() => approveProduct(p)}><CircleCheck size={14} /> Approve</button>}
                              {p.status === 'pending' && <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `product-${p.id}`} onClick={() => rejectProduct(p)}><Ban size={14} /> Reject</button>}
                              <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `product-${p.id}`} onClick={() => removeProduct(p)}><Trash2 size={14} /> Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── Categories ───────────────────────────────────────── */}
          {tab === 'categories' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Categories</h2><p>Round icons on the home page, in the same order as the sort numbers here. A category with products cannot be removed until its products are moved.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'category', item: null })}><Plus size={16} /> Add category</button>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Category</th><th>Link</th><th>Products</th><th>Sort</th><th>Visible</th><th>Actions</th></tr></thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.name}</strong></td>
                        <td><code>/category/{c.slug}</code></td>
                        <td>{products.filter((p) => p.category_id === c.id).length}</td>
                        <td>{c.sort}</td>
                        <td>{c.active ? 'Yes' : 'No'}</td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'category', item: c })}><Pencil size={14} /> Edit</button>
                            <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `category-${c.id}`} onClick={() => { if (window.confirm(`Remove the category “${c.name}”?`)) deleteRow(`/api/categories/${c.id}`, 'Category removed.', `category-${c.id}`); }}><Trash2 size={14} /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ── Banners ──────────────────────────────────────────── */}
          {tab === 'banners' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Promo banners</h2><p>Customers see the hero for the active theme only. It shows one banner at a time and slides through the active ones for that theme.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'banner', item: null })}><Plus size={16} /> Add banner</button>
              </div>
              <div className="banner-admin-grid">
                {banners.map((b) => (
                  <article key={b.id} className="banner-admin-card">
                    <div className={`banner-preview tone-${b.tone}`}>
                      <small>{b.eyebrow}</small>
                      <strong>{b.title}</strong>
                      <span>{b.subtitle}</span>
                      <em>{b.cta_label} →</em>
                    </div>
                    <div className="banner-admin-meta">
                      <div><span className="mini-flag">{THEMES.find((t) => t.id === b.theme)?.name || b.theme}</span><span className={`prod-pill ${b.active ? 'prod-live' : 'prod-rejected'}`}>{b.active ? 'Active' : 'Off'}</span><small>Sort {b.sort} · link {b.cta_link}</small></div>
                      <div className="table-actions">
                        <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'banner', item: b })}><Pencil size={14} /> Edit</button>
                        <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `banner-${b.id}`} onClick={() => { if (window.confirm('Delete this banner?')) deleteRow(`/api/banners/${b.id}`, 'Banner deleted.', `banner-${b.id}`); }}><Trash2 size={14} /> Delete</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* ── Themes ───────────────────────────────────────────── */}
          {tab === 'themes' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Seasonal theme</h2><p>The active theme changes the top strip message, hero banners, gentle background accents and — at Christmas — falling snow. Motion respects the visitor’s reduced-motion setting.</p></div></div>
              <div className="theme-grid">
                {THEMES.map((t) => {
                  const active = t.id === theme;
                  return (
                    <article key={t.id} className={`theme-card${active ? ' on' : ''}`}>
                      <div className="theme-symbol" style={{ background: `${t.accent}18`, color: t.accent }}>{t.name.charAt(0)}</div>
                      <div className="theme-card-body">
                        <div className="theme-title"><h3>{t.name}</h3>{active && <span className="prod-pill prod-live">Active now</span>}</div>
                        <p>{t.blurb}</p>
                        <small>“{t.greeting}” · {banners.filter((b) => b.theme === t.id && b.active).length} active banner{banners.filter((b) => b.theme === t.id && b.active).length === 1 ? '' : 's'}</small>
                      </div>
                      <button type="button" className={`btn btn-sm ${active ? 'btn-outline' : 'btn-primary'}`} disabled={active || themeBusy === t.id} onClick={() => switchTheme(t.id)}>
                        {themeBusy === t.id ? <Spinner size={15} /> : active ? <CircleCheck size={15} /> : null} {active ? 'In use' : 'Switch to this theme'}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── Vouchers ─────────────────────────────────────────── */}
          {tab === 'vouchers' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Vouchers</h2><p>Active, unexpired vouchers appear on the customer Vouchers page and can be applied at checkout.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'voucher', item: null })}><Plus size={16} /> Create voucher</button>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Code</th><th>Discount</th><th>Minimum spend</th><th>Used</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {vouchers.map((v) => (
                      <tr key={v.id}>
                        <td><strong>{v.code}</strong><small className="block-small">{v.description}</small></td>
                        <td>{v.type === 'percent' ? `${v.value}%${v.max_discount ? ` (max ${naira(v.max_discount)})` : ''}` : naira(v.value)}</td>
                        <td>{v.min_spend > 0 ? naira(v.min_spend) : 'None'}</td>
                        <td>{v.used}{v.usage_limit ? ` / ${v.usage_limit}` : ''}</td>
                        <td>{v.expires_at ? formatDate(v.expires_at) : 'No expiry'}</td>
                        <td><span className={`prod-pill ${v.active ? 'prod-live' : 'prod-rejected'}`}>{v.active ? 'Active' : 'Off'}</span></td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'voucher', item: v })}><Pencil size={14} /> Edit</button>
                            <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `voucher-${v.id}`} onClick={() => { if (window.confirm(`Delete voucher ${v.code}? Orders that used it keep their discount.`)) deleteRow(`/api/vouchers/${v.id}`, 'Voucher deleted.', `voucher-${v.id}`); }}><Trash2 size={14} /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ── Orders ───────────────────────────────────────────── */}
          {tab === 'orders' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Orders</h2><p>Move an order through Placed → Confirmed → Ready for pickup → Collected. Cancelling or refunding an order releases its reserved stock and voucher use once.</p></div></div>
              <div className="table-toolbar">
                <div className="input-icon"><Search size={16} /><input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search order ref, customer, email or phone" aria-label="Search orders" /></div>
                <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)} aria-label="Filter orders by status">
                  <option value="all">All statuses ({orders.length})</option>
                  {['Placed', 'Confirmed', 'Ready for pickup', 'Collected', 'Cancelled', 'Refunded'].map((s) => <option key={s} value={s}>{s} ({orders.filter((o) => o.status === s).length})</option>)}
                </select>
              </div>
              {filteredOrders.length === 0 ? (
                <div className="table-empty">No orders match this view.</div>
              ) : (
                <div className="admin-order-list">
                  {filteredOrders.map((o) => <AdminOrderRow key={`${o.id}-${o.status}`} order={o} onUpdated={afterChange} />)}
                </div>
              )}
            </section>
          )}

          {/* ── Vendors ──────────────────────────────────────────── */}
          {tab === 'vendors' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Vendors</h2><p>Vendor applications wait for your approval before they can add goods. Check the NIN, name, ID photo, selfie, bank details and store details, then approve or reject. Approval also marks the NIN check as done. After approval, new and edited listings wait for approval on the Products tab.</p></div></div>
              {vendors.length === 0 ? (
                <div className="table-empty">No vendor accounts yet. Vendors register from the “Sell on Omniseller” page.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Vendor and application</th><th>Contact and checks</th><th>Vendor access</th><th>Listings</th><th>Orders</th><th>Sales from their items</th><th>Account</th></tr></thead>
                    <tbody>
                      {vendors.map((v) => {
                        const vs = v.vendor_status || 'approved';
                        return (
                        <tr key={v.id}>
                          <td>
                            <strong>{v.name}</strong>
                            {v.store_name ? <small className="block-small">Store: {v.store_name}</small> : null}
                            {v.role === 'admin' ? <small className="block-small">Admin account · {v.vendor_type === 'corporate' ? 'Company (CAC)' : 'Individual'}</small> : <small className="block-small">Joined {formatDate(v.created_at)}</small>}
                          </td>
                          <td>
                            {v.email}<small className="block-small">{v.vendor_phone || v.phone || 'No phone'}</small>
                            {v.vendor_full_name ? <small className="block-small">Name on NIN: {v.vendor_full_name}</small> : null}
                            {v.nin ? <small className="block-small">NIN: {v.nin}{v.nin_status ? ` · ${v.nin_status}` : ''}</small> : null}
                            {v.bank_name ? <small className="block-small">{v.bank_name} · {v.bank_account_name} · {v.bank_account_no}</small> : null}
                            {v.vendor_city || v.vendor_address ? <small className="block-small">{[v.vendor_city, v.vendor_address].filter(Boolean).join(', ')}</small> : null}
                            {v.vendor_type === 'corporate' && v.vendor_cac ? <small className="block-small">CAC: {v.vendor_cac}</small> : null}
                            {(v.id_document || v.vendor_selfie) ? (
                              <span className="vendor-docs">
                                {v.id_document && <a href={v.id_document} target="_blank" rel="noopener noreferrer" className="inline-link">View ID photo</a>}
                                {v.vendor_selfie && <a href={v.vendor_selfie} target="_blank" rel="noopener noreferrer" className="inline-link">View selfie</a>}
                              </span>
                            ) : null}
                          </td>
                          <td>
                            <span className={`prod-pill ${vs === 'approved' ? 'prod-live' : vs === 'pending' ? 'prod-pending' : 'prod-rejected'}`}>{vs === 'approved' ? 'Approved' : vs === 'pending' ? 'Waiting for approval' : 'Rejected'}</span>
                            <div className="table-actions">
                              {vs !== 'approved' && <button type="button" className="btn btn-dark btn-xs" disabled={busyId === `vendor-${v.id}`} onClick={() => reviewVendor(v, 'approve')}><CircleCheck size={14} /> Approve</button>}
                              {vs !== 'rejected' && <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `vendor-${v.id}`} onClick={() => reviewVendor(v, 'reject')}><Ban size={14} /> Reject</button>}
                            </div>
                          </td>
                          <td>{v.live_count} live · {v.pending_count} pending<small className="block-small">{v.product_count} total</small></td>
                          <td>{v.order_count}</td>
                          <td>
                            {naira(v.revenue)}
                            <small className="block-small">Fee 8.5%: {naira(Math.round(v.revenue * VENDOR_COMMISSION_RATE))} · Payout: {naira(v.revenue - Math.round(v.revenue * VENDOR_COMMISSION_RATE))}</small>
                          </td>
                          <td>
                            <span className={`prod-pill ${v.active ? 'prod-live' : 'prod-rejected'}`}>{v.active ? 'Active' : 'Suspended'}</span>
                            <button type="button" className={`btn btn-xs ${v.active ? 'btn-ghost danger' : 'btn-outline'}`} disabled={busyId === `user-${v.id}`} onClick={() => toggleUser(v.id, Boolean(v.active), v.name, 'vendor')}>{v.active ? 'Suspend' : 'Reactivate'}</button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── Customers ────────────────────────────────────────── */}
          {tab === 'customers' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Customers</h2><p>Customer accounts, order counts and lifetime spend on paid or test-paid orders.</p></div></div>
              {customers.length === 0 ? (
                <div className="table-empty">No customer accounts yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Customer</th><th>Contact</th><th>Orders</th><th>Spend</th><th>Joined</th><th>Account</th></tr></thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td><div className="table-person"><AvatarImage src={c.picture} name={c.name} size={32} /><strong>{c.name}</strong></div></td>
                          <td>{c.email}<small className="block-small">{c.phone || 'No phone'}</small></td>
                          <td>{c.order_count}{c.last_order ? <small className="block-small">Last {formatDate(c.last_order)}</small> : null}</td>
                          <td>{naira(c.spend)}</td>
                          <td>{formatDate(c.created_at)}</td>
                          <td>
                            <span className={`prod-pill ${c.active ? 'prod-live' : 'prod-rejected'}`}>{c.active ? 'Active' : 'Suspended'}</span>
                            <button type="button" className={`btn btn-xs ${c.active ? 'btn-ghost danger' : 'btn-outline'}`} disabled={busyId === `user-${c.id}`} onClick={() => toggleUser(c.id, Boolean(c.active), c.name, 'customer')}>{c.active ? 'Suspend' : 'Reactivate'}</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── Admins ───────────────────────────────────────────── */}
          {tab === 'admins' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Admin emails</h2><p>An email on this list gets the admin dashboard. When that person signs up or signs in, the account becomes admin. If the account already exists, it switches to admin at once and /admin opens the dashboard for it.</p></div></div>
              <form className="admin-add-form" onSubmit={addAdmin}>
                <label className="field">
                  <span>Add an email as admin</span>
                  <input type="email" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="name@example.com" required />
                </label>
                <button type="submit" className="btn btn-primary" disabled={adminBusy || !newAdminEmail.trim()}><Plus size={16} /> Add admin</button>
              </form>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Email</th><th>Where it comes from</th><th>Remove</th></tr></thead>
                  <tbody>
                    {admins.map((a) => {
                      const isMe = user.email.toLowerCase() === a.email.toLowerCase();
                      return (
                        <tr key={a.email}>
                          <td><strong>{a.email}</strong>{isMe ? <small className="block-small">You</small> : null}</td>
                          <td>{a.source === 'added' ? `Added here${a.added_by ? ` by ${a.added_by}` : ''}` : a.source === 'built-in' ? 'Built-in admin' : 'Server settings (Railway variables)'}</td>
                          <td>
                            {a.source === 'added' && !isMe ? (
                              <button type="button" className="btn btn-ghost btn-xs danger" disabled={adminBusy} onClick={() => removeAdmin(a.email)}><Trash2 size={14} /> Remove</button>
                            ) : (
                              <span className="muted small">{isMe ? 'Your account' : 'Managed in server settings'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ── Reviews ──────────────────────────────────────────── */}
          {tab === 'reviews' && (
            <section className="panel" data-reveal>
              <div className="panel-head"><div><h2>Reviews</h2><p>Customer reviews across all products. Deleting a review removes it from the product page and lets that customer review the item again.</p></div></div>
              {reviews.length === 0 ? (
                <div className="table-empty">No reviews yet.</div>
              ) : (
                <div className="admin-review-list">
                  {reviews.map((r) => (
                    <article key={r.id} className="admin-review-card">
                      <div className="admin-review-head">
                        <div>
                          <AppLink href={`/product/${r.product_slug}`} className="inline-link"><strong>{r.product_title}</strong></AppLink>
                          <span>{r.author_name} · {formatDate(r.created_at)}</span>
                        </div>
                        <div className="admin-review-tags">
                          <span className="rating-badge">{r.rating} out of 5</span>
                        </div>
                      </div>
                      <p>{r.body}</p>
                      <div className="admin-review-foot">
                        <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `review-${r.id}`} onClick={() => { if (window.confirm('Delete this review? It will be removed from the product page and the customer can submit a new one.')) deleteRow(`/api/admin/reviews/${r.id}`, 'Review deleted.', `review-${r.id}`); }}><Trash2 size={14} /> Delete review</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── Pickup points ────────────────────────────────────── */}
          {tab === 'pickup' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Pickup points</h2><p>Customers choose one of the active points at checkout. Changing an address or hours here does not change orders that were already placed.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'pickup', item: null })}><Plus size={16} /> Add pickup point</button>
              </div>
              <div className="pickup-admin-grid">
                {pickups.map((p) => (
                  <article key={p.id} className="pickup-admin-card">
                    <div className="pickup-admin-head">
                      <span className="quick-icon"><MapPin size={20} /></span>
                      <div><strong>{p.name}</strong><span className={`prod-pill ${p.active ? 'prod-live' : 'prod-rejected'}`}>{p.active ? 'Active' : 'Hidden'}</span></div>
                    </div>
                    <p>{p.address}</p>
                    <ul>
                      <li><strong>{p.weekday_label}:</strong> {formatTime(p.weekday_open)} to {formatTime(p.weekday_close)}</li>
                      <li><strong>{p.saturday_label}:</strong> {formatTime(p.saturday_open)} to {formatTime(p.saturday_close)}</li>
                    </ul>
                    <div className="table-actions">
                      <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'pickup', item: p })}><Pencil size={14} /> Edit</button>
                      <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `pickup-${p.id}`} onClick={() => { if (window.confirm(`Remove “${p.name}”? Existing orders keep their pickup details.`)) deleteRow(`/api/pickup-points/${p.id}`, 'Pickup point removed.', `pickup-${p.id}`); }}><Trash2 size={14} /> Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* ── Delivery areas ──────────────────────────────────── */}
          {tab === 'delivery' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Delivery areas and charges</h2><p>Customers choose one of these areas for delivery in Port Harcourt only. The charge is added to the order total at checkout. Change an amount or add an area at any time.</p></div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'delivery', item: null })}><Plus size={16} /> Add delivery area</button>
              </div>
              {deliveries.length === 0 ? (
                <div className="table-empty">No delivery areas yet. Add an area to switch delivery on at checkout.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Area</th><th>Charge</th><th>Sort</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {deliveries.map((d) => (
                        <tr key={d.id}>
                          <td><strong>{d.name}</strong></td>
                          <td><strong>{naira(d.amount)}</strong></td>
                          <td>{d.sort}</td>
                          <td><span className={`prod-pill ${d.active ? 'prod-live' : 'prod-rejected'}`}>{d.active ? 'Active' : 'Hidden'}</span></td>
                          <td>
                            <div className="table-actions">
                              <button type="button" className="btn btn-outline btn-xs" onClick={() => setModal({ type: 'delivery', item: d })}><Pencil size={14} /> Edit</button>
                              <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `delivery-${d.id}`} onClick={() => { if (window.confirm(`Remove delivery area “${d.name}”? Existing orders keep their delivery details.`)) deleteRow(`/api/delivery-locations/${d.id}`, 'Delivery area removed.', `delivery-${d.id}`); }}><Trash2 size={14} /> Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── Item requests ───────────────────────────────────── */}
          {tab === 'requests' && (
            <section className="panel" data-reveal>
              <div className="panel-head">
                <div><h2>Item requests</h2><p>Items customers asked for. When the item is in the store, mark it as available. The customer gets an email, and a browser notification if they turned it on.</p></div>
              </div>
              {itemRequests.length === 0 ? (
                <div className="table-empty">No item requests yet. Customers send them from the “Request an item” page.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Item</th><th>Customer</th><th>Notify</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {itemRequests.map((r) => (
                        <tr key={r.id}>
                          <td><strong>{r.title}</strong>{r.details ? <small className="block-small">{r.details}</small> : null}{r.budget ? <small className="block-small">Budget: {naira(r.budget)}</small> : null}<small className="block-small">Sent {formatDate(r.created_at)}</small></td>
                          <td>{r.name}<small className="block-small">{r.email}</small><small className="block-small">{r.phone || 'No phone'}</small></td>
                          <td>{r.notify_email ? 'Email' : 'No'}{r.notify_browser ? ' + browser' : ''}</td>
                          <td>
                            <span className={`prod-pill ${r.status === 'available' ? 'prod-live' : r.status === 'closed' ? 'prod-rejected' : 'prod-pending'}`}>{r.status === 'available' ? 'Available' : r.status === 'closed' ? 'Closed' : 'Open'}</span>
                            {r.admin_note ? <small className="block-small">{r.admin_note}</small> : null}
                            {r.notified_at ? <small className="block-small">Notified {formatDate(r.notified_at)}</small> : null}
                          </td>
                          <td>
                            <div className="table-actions">
                              {r.status !== 'available' && <button type="button" className="btn btn-dark btn-xs" disabled={busyId === `req-${r.id}`} onClick={() => updateItemRequest(r.id, 'available')}><CircleCheck size={14} /> Mark available</button>}
                              {r.status === 'open' ? <button type="button" className="btn btn-outline btn-xs" disabled={busyId === `req-${r.id}`} onClick={() => updateItemRequest(r.id, 'closed')}>Close</button> : <button type="button" className="btn btn-outline btn-xs" disabled={busyId === `req-${r.id}`} onClick={() => updateItemRequest(r.id, 'open')}>Reopen</button>}
                              <button type="button" className="btn btn-ghost btn-xs danger" disabled={busyId === `req-${r.id}`} onClick={() => deleteItemRequest(r.id)}><Trash2 size={14} /> Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ── Connections and keys ─────────────────────────────── */}
          {tab === 'settings' && (
                <section className="panel" data-reveal>
                  <div className="panel-head"><div><h2>Connect with us: social links</h2><p>These links show in the footer under “Connect with us”. Add your WhatsApp Channel link and your other social pages.</p></div></div>
                  <form className="form-grid" onSubmit={saveSocials}>
                    <label className="field field-wide"><span>WhatsApp Channel link</span><input value={socials.whatsapp} onChange={(e) => setSocials((s) => ({ ...s, whatsapp: e.target.value }))} placeholder="https://whatsapp.com/channel/..." /></label>
                    <label className="field"><span>Instagram</span><input value={socials.instagram} onChange={(e) => setSocials((s) => ({ ...s, instagram: e.target.value }))} placeholder="https://instagram.com/..." /></label>
                    <label className="field"><span>TikTok</span><input value={socials.tiktok} onChange={(e) => setSocials((s) => ({ ...s, tiktok: e.target.value }))} placeholder="https://tiktok.com/@..." /></label>
                    <label className="field"><span>Facebook</span><input value={socials.facebook} onChange={(e) => setSocials((s) => ({ ...s, facebook: e.target.value }))} placeholder="https://facebook.com/..." /></label>
                    <label className="field"><span>X (Twitter)</span><input value={socials.x} onChange={(e) => setSocials((s) => ({ ...s, x: e.target.value }))} placeholder="https://x.com/..." /></label>
                    <div className="field-wide form-actions">
                      <button type="submit" className="btn btn-primary" disabled={socialsBusy}>{socialsBusy ? <Spinner size={16} /> : null}{socialsBusy ? 'Saving…' : 'Save social links'}</button>
                    </div>
                  </form>
                </section>
          )}
          {tab === 'settings' && (
                <section className="panel" data-reveal>
                  <div className="panel-head"><div><h2>Connections &amp; keys</h2><p>Secrets live in your server environment file and are never shown in this dashboard or sent to the browser.</p></div></div>
                  <div className="conn-row">
                    <span className={`conn-icon ${config.paystackEnabled ? 'ok' : 'wait'}`}><CreditCard size={19} /></span>
                    <div>
                      <strong>Paystack payments: {config.paystackEnabled ? 'connected' : 'test mode'}</strong>
                      <p>{config.paystackEnabled ? 'Customers pay on Paystack’s secure page. The callback and webhook confirm payment before an order moves forward.' : 'Checkout currently records a clearly marked test payment and charges no real money.'}</p>
                      <small>Keys: <code>PAYSTACK_SECRET_KEY</code>, <code>PAYSTACK_PUBLIC_KEY</code></small>
                    </div>
                  </div>
                  <div className="conn-row">
                    <span className="conn-icon ok"><ShieldCheck size={19} /></span>
                    <div>
                      <strong>Database: SQLite</strong>
                      <p>Products, accounts, orders, reviews and settings are stored in one database file. Back it up by copying the <code>data</code> folder. Set <code>DATA_DIR</code> to move the folder, or <code>DATABASE_PATH</code> to move only the database file.</p>
                      <small>Public app address: <code>NEXT_PUBLIC_APP_URL</code> (used for Paystack callbacks).</small>
                    </div>
                  </div>
                  <Alert tone="info">Admin passwords are not hard-coded. The first admin is created from <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> in your environment file. <code>omniseller.admin@gmail.com</code> and <code>osimvictorific@gmail.com</code> are always admin accounts. Set their passwords with <code>OMNISELLER_ADMIN_PASSWORD</code> and <code>OSIM_ADMIN_PASSWORD</code> in your environment settings; the server applies them on start. You can also change your password from Account → Change password.</Alert>
                </section>
          )}
        </div>
      )}

      {modal?.type === 'product' && <ProductModal key={modal.item?.id || 'new'} item={modal.item} categories={categories.length ? categories : storeCategories} onClose={() => setModal(null)} onSaved={afterChange} />}
      {modal?.type === 'category' && <CategoryModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={afterChange} />}
      {modal?.type === 'banner' && <BannerModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={afterChange} />}
      {modal?.type === 'voucher' && <VoucherModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={afterChange} />}
      {modal?.type === 'pickup' && <PickupModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={afterChange} />}
      {modal?.type === 'delivery' && <DeliveryModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={afterChange} />}
    </div>
  );
}
