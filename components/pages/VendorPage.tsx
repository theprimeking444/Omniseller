'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight, BadgeCheck, Ban, Boxes, CircleAlert, CircleCheck, Clock, ImagePlus, LayoutDashboard, LogOut, Package, Pencil, Plus, ReceiptText, RefreshCw, ShieldCheck, Store, Trash2, Upload, X,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, EmptyState, ProductImage, Spinner, StatusPill } from '../ui';
import { naira, statusTone } from '@/lib/format';
import type { Order, Product } from '@/lib/types';

type VendorOrder = Order & { vendor_subtotal: number };

type FormState = {
  title: string;
  category_id: string;
  description: string;
  price: string;
  compare: string;
  confirmed: boolean;
  stock: string;
  sizes: string;
  colors: string;
  images: string[];
};

const EMPTY_FORM: FormState = { title: '', category_id: '', description: '', price: '', compare: '', confirmed: false, stock: '1', sizes: '', colors: '', images: [] };

function productStatus(status: string) {
  if (status === 'approved') return { label: 'Live', cls: 'prod-live' };
  if (status === 'rejected') return { label: 'Rejected', cls: 'prod-rejected' };
  return { label: 'Pending approval', cls: 'prod-pending' };
}

export default function VendorPage() {
  const { user, authReady, refreshUser, logout, categories, toast, bump, navigate } = useStore();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'form'>('overview');
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listError, setListError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const [pRes, oRes] = await Promise.all([fetch('/api/vendor/products', { cache: 'no-store' }), fetch('/api/vendor/orders', { cache: 'no-store' })]);
      const pData = await pRes.json().catch(() => ({}));
      const oData = await oRes.json().catch(() => ({}));
      if (!pRes.ok) throw new Error(pData.error || 'Could not load your products.');
      setProducts(pData.products || []);
      setOrders(oRes.ok ? oData.orders || [] : []);
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'vendor' && user.vendor_status === 'approved') load();
  }, [user, load]);

  // A vendor waiting for approval checks again when the page opens or the user clicks Check again.
  useEffect(() => {
    if (authReady && user?.role === 'vendor' && user.vendor_status !== 'approved') refreshUser();
  }, [authReady, user?.role, user?.vendor_status, refreshUser]);

  function openAdd() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, category_id: String(categories[0]?.id || '') });
    setFormError('');
    setTab('form');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      title: p.title,
      category_id: String(p.category_id),
      description: p.description,
      price: String(p.price),
      compare: p.compare_at_price ? String(p.compare_at_price) : '',
      confirmed: Boolean(p.was_price_confirmed),
      stock: String(p.stock),
      sizes: (p.sizes || []).join(', '),
      colors: (p.colors || []).join(', '),
      images: p.images || [],
    });
    setFormError('');
    setTab('form');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function uploadImages(files: FileList | null) {
    if (!files || !files.length) return;
    setFormError('');
    setUploading(true);
    try {
      const room = 5 - form.images.length;
      const chosen = Array.from(files).slice(0, Math.max(0, room));
      if (files.length > room) toast('You can add up to 5 photos per product.', 'error');
      const added: string[] = [];
      for (const file of chosen) {
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
          setFormError('Use JPG, PNG, WebP or GIF images.');
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          setFormError('Each photo must be 5MB or less.');
          continue;
        }
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setFormError(data.error || 'We could not upload that photo.');
          continue;
        }
        added.push(data.url);
      }
      if (added.length) setForm((f) => ({ ...f, images: [...f.images, ...added].slice(0, 5) }));
    } catch {
      setFormError('We could not upload those photos. Check your connection and try again.');
    } finally {
      setUploading(false);
    }
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (form.title.trim().length < 2) return setFormError('Enter a product name.');
    if (!form.category_id) return setFormError('Choose a category.');
    if (form.description.trim().length < 10) return setFormError('Write a description of at least 10 characters.');
    if (form.price === '' || Number(form.price) < 0) return setFormError('Enter a valid price in naira.');
    if (form.stock === '' || Number(form.stock) < 0) return setFormError('Enter the stock you have available.');
    if (!form.images.length) return setFormError('Add at least one product photo.');
    if (form.compare && !form.confirmed) return setFormError('Tick the box to confirm this item was really sold at the previous price, or clear the previous price.');
    setFormBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        category_id: Number(form.category_id),
        description: form.description.trim(),
        price: Number(form.price),
        compare_at_price: form.compare === '' ? null : Number(form.compare),
        was_price_confirmed: form.confirmed,
        stock: Number(form.stock),
        sizes: form.sizes,
        colors: form.colors,
        images: form.images,
      };
      const res = await fetch(editing ? `/api/products/${editing.id}` : '/api/products', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'We could not save the product.');
        return;
      }
      toast(editing ? 'Changes sent to Omniseller for approval.' : 'Product submitted. It goes live after approval.');
      bump();
      await load();
      setTab('products');
      setEditing(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      setFormError('We could not reach the server. Please try again.');
    } finally {
      setFormBusy(false);
    }
  }

  async function deleteProduct(p: Product) {
    if (!window.confirm(`Delete “${p.title}”? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || 'We could not delete the product.', 'error');
        return;
      }
      toast('Product deleted.');
      bump();
      await load();
    } catch {
      toast('We could not reach the server.', 'error');
    }
  }

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 260 }} /></div>;
  }

  // ── Visitor: vendor landing and registration ─────────────────────────────
  if (!user) {
    return (
      <div className="container page-pad">
        <div className="vendor-landing">
          <div className="vendor-pitch" data-reveal>
            <span className="eyebrow">Sell on Omniseller</span>
            <h1>Your goods. Our storefront. One simple dashboard.</h1>
            <p className="lead">Apply for a vendor account. An admin must accept your application before you can add goods. After that, add products with photos, prices and variants, and every new listing is checked before it goes live.</p>
            <ul className="vendor-benefits">
              <li><span><Boxes size={19} /></span><div><strong>Add real goods</strong><p>Photos, price, stock, sizes and colours in one form.</p></div></li>
              <li><span><ShieldCheck size={19} /></span><div><strong>Admin checks first</strong><p>Your vendor account needs admin approval. New and edited listings also wait for approval.</p></div></li>
              <li><span><Package size={19} /></span><div><strong>Pickup handled at UNIPORT &amp; CHOBA</strong><p>Customers collect from our pickup points. You focus on your goods.</p></div></li>
            </ul>
            <div className="vendor-pitch-note"><Store size={17} /> Vendor accounts are separate from customer accounts. You can use the same email if you like.</div>
          </div>
          <div className="vendor-auth-card" data-reveal>
            <AuthForm
              mode={authMode}
              onModeChange={setAuthMode}
              role="vendor"
              next="/vendor"
              onSuccess={async (u) => {
                await refreshUser();
                bump();
                if (u.role === 'vendor' && u.vendor_status === 'approved') toast('Welcome to your vendor dashboard.');
                else if (u.role === 'vendor') toast('Your vendor application was sent. An admin will review it.');
                else toast('You are signed in, but this is not a vendor account.');
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'vendor') {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<Store size={30} />}
          title="This area is for vendor accounts"
          text={`You are signed in as ${user.email} (${user.role}). Vendor tools need a vendor account, so your customer account stays separate.`}
          action={
            <div className="inline-actions">
              {user.role === 'admin' && <AppLink href="/admin" className="btn btn-primary">Go to admin dashboard</AppLink>}
              {user.role !== 'admin' && <AppLink href="/account" className="btn btn-primary">Go to your account</AppLink>}
              <button type="button" className="btn btn-outline" onClick={logout}><LogOut size={16} /> Sign out</button>
            </div>
          }
        />
      </div>
    );
  }

  // ── Vendor waiting for admin approval (or not accepted) ────────────────
  if (user.vendor_status !== 'approved') {
    const rejected = user.vendor_status === 'rejected';
    return (
      <div className="container page-pad">
        <EmptyState
          icon={rejected ? <Ban size={30} /> : <Clock size={30} />}
          title={rejected ? 'Your vendor application was not accepted' : 'Your vendor application is waiting for admin approval'}
          text={
            rejected
              ? 'An admin did not accept this vendor account, so you cannot add goods. Contact Omniseller support if you think this is a mistake.'
              : 'An admin will review your application before you can add goods. When it is accepted, your vendor dashboard opens here. Check again later.'
          }
          action={
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={async () => { await refreshUser(); }}><RefreshCw size={16} /> Check again</button>
              <AppLink href="/" className="btn btn-outline">Back to the store</AppLink>
              <button type="button" className="btn btn-outline" onClick={logout}><LogOut size={16} /> Sign out</button>
            </div>
          }
        />
      </div>
    );
  }

  const live = products.filter((p) => p.status === 'approved').length;
  const pending = products.filter((p) => p.status === 'pending').length;
  const rejected = products.filter((p) => p.status === 'rejected').length;
  const validOrders = orders.filter((o) => ['paid', 'test'].includes(o.payment_status) && !['Cancelled', 'Refunded'].includes(o.status));
  const revenue = validOrders.reduce((sum, o) => sum + o.vendor_subtotal, 0);
  const activeOrders = orders.filter((o) => ['Placed', 'Confirmed', 'Ready for pickup'].includes(o.status)).length;

  return (
    <div className="container page-pad">
      <div className="dash-head" data-reveal>
        <div>
          <span className="eyebrow">Vendor dashboard</span>
          <h1>Welcome, {user.name.split(' ')[0]}</h1>
          <p>Add your goods and follow orders that include your items. Only admins see approval controls.</p>
        </div>
        <div className="dash-head-actions">
          <AppLink href="/search" className="btn btn-outline">View store</AppLink>
          <button type="button" className="btn btn-primary" onClick={openAdd}><Plus size={17} /> Add product</button>
        </div>
      </div>

      {listError && <div style={{ marginBottom: 16 }}><Alert tone="error">{listError}</Alert></div>}

      <div className="dash-tabs">
        <button type="button" className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}><LayoutDashboard size={17} /> Overview</button>
        <button type="button" className={tab === 'products' || tab === 'form' ? 'on' : ''} onClick={() => { setTab('products'); setEditing(null); }}><Boxes size={17} /> My products <span>{products.length}</span></button>
        <button type="button" className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}><ReceiptText size={17} /> My orders <span>{orders.length}</span></button>
      </div>

      {tab === 'overview' && (
        <div className="dash-body">
          <div className="stat-grid">
            <div className="stat-card"><span className="stat-icon orange"><CircleCheck size={20} /></span><div><small>Live listings</small><strong>{live}</strong><em>Visible to customers</em></div></div>
            <div className="stat-card"><span className="stat-icon gold"><Clock size={20} /></span><div><small>Awaiting approval</small><strong>{pending}</strong><em>Checked by an admin</em></div></div>
            <div className="stat-card"><span className="stat-icon green"><Package size={20} /></span><div><small>Active orders</small><strong>{activeOrders}</strong><em>Placed, confirmed or ready</em></div></div>
            <div className="stat-card"><span className="stat-icon dark"><ReceiptText size={20} /></span><div><small>Sales from your items</small><strong>{naira(revenue)}</strong><em>{validOrders.length} paid {validOrders.length === 1 ? 'order' : 'orders'}</em></div></div>
          </div>

          {rejected > 0 && (
            <div style={{ marginTop: 16 }}><Alert tone="error">{rejected} {rejected === 1 ? 'listing was' : 'listings were'} rejected. Open My products to read the reason and edit the listing.</Alert></div>
          )}

          <div className="dash-two-col">
            <section className="panel" data-reveal>
              <div className="panel-head"><h2>Recent orders with your items</h2><button type="button" className="text-link plain" onClick={() => setTab('orders')}>See all <ArrowRight size={15} /></button></div>
              {loading ? <div className="sk sk-line" style={{ height: 120 }} /> : orders.length === 0 ? (
                <p className="muted">No orders yet. Once a customer buys one of your live products, the order appears here.</p>
              ) : (
                <div className="dash-order-list">
                  {orders.slice(0, 4).map((o) => (
                    <div key={o.id} className="dash-order-row">
                      <div><strong>{o.order_ref}</strong><small>{(o.items || []).map((i) => `${i.title} × ${i.qty}`).join(', ')}</small></div>
                      <div className="dash-order-end"><StatusPill status={o.status} /><strong>{naira(o.vendor_subtotal)}</strong></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="panel" data-reveal>
              <div className="panel-head"><h2>Listing status</h2></div>
              <div className="listing-status-list">
                <div><span className="status-dot ok" /><strong>{live}</strong><span>Live on the store</span></div>
                <div><span className="status-dot wait" /><strong>{pending}</strong><span>Waiting for admin approval</span></div>
                <div><span className="status-dot bad" /><strong>{rejected}</strong><span>Need changes</span></div>
              </div>
              <p className="summary-help">When you edit a live listing, it goes back to “Pending approval” until an admin checks the change. This keeps the store accurate for customers.</p>
              <button type="button" className="btn btn-primary btn-block" onClick={openAdd}><Plus size={17} /> Add another product</button>
            </section>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="dash-body">
          <section className="panel" data-reveal>
            <div className="panel-head">
              <div><h2>My products</h2><p>New goods go live only after an admin approves them.</p></div>
              <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={16} /> Add product</button>
            </div>
            {loading ? <div className="sk sk-line" style={{ height: 160 }} /> : products.length === 0 ? (
              <EmptyState icon={<Boxes size={28} />} title="No products yet" text="Add your first product with clear photos and honest details. It will be sent for approval." action={<button type="button" className="btn btn-primary" onClick={openAdd}><Plus size={16} /> Add your first product</button>} />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {products.map((p) => {
                      const st = productStatus(p.status);
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="table-product">
                              <span className="table-thumb"><ProductImage src={p.images?.[0]} alt={p.title} /></span>
                              <div><strong>{p.title}</strong><small>{p.review_count ? `${p.rating} / 5 · ${p.review_count} reviews` : 'No customer reviews yet'}</small></div>
                            </div>
                          </td>
                          <td>{p.category_name}</td>
                          <td>{naira(p.price)}</td>
                          <td>{p.stock}</td>
                          <td>
                            <span className={`prod-pill ${st.cls}`}>{st.label}</span>
                            {p.status === 'rejected' && p.reject_reason && <small className="reject-reason">{p.reject_reason}</small>}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button type="button" className="btn btn-outline btn-xs" onClick={() => openEdit(p)}><Pencil size={14} /> Edit</button>
                              <button type="button" className="btn btn-ghost btn-xs danger" onClick={() => deleteProduct(p)}><Trash2 size={14} /> Delete</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'form' && (
        <div className="dash-body">
          <section className="panel product-form-panel" data-reveal>
            <div className="panel-head">
              <div>
                <h2>{editing ? 'Edit product' : 'Add a product'}</h2>
                <p>{editing ? 'Saving sends this listing back to Omniseller for approval.' : 'Your listing goes live after an admin approves it.'}</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTab('products'); setEditing(null); }}><X size={16} /> Cancel</button>
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <form className="form-grid" onSubmit={saveProduct}>
              <label className="field field-wide">
                <span>Product name</span>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Hand-beaded Statement Necklace" maxLength={120} required />
              </label>
              <label className="field">
                <span>Category</span>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
                  <option value="">Choose a category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Stock available</span>
                <input type="number" min={0} step={1} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
              </label>
              <label className="field field-wide">
                <span>Description</span>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} placeholder="Describe the material, size, fit, scent or what is included. Be clear and honest." maxLength={5000} required />
              </label>
              <label className="field">
                <span>Price (₦)</span>
                <input type="number" min={0} step={1} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="e.g. 12500" required />
              </label>
              <label className="field">
                <span>Previous price (₦) — optional</span>
                <input type="number" min={0} step={1} value={form.compare} onChange={(e) => setForm({ ...form, compare: e.target.value })} placeholder="Only if it was really sold at this price" />
              </label>
              <label className="check-row field-wide">
                <input type="checkbox" checked={form.confirmed} onChange={(e) => setForm({ ...form, confirmed: e.target.checked, compare: e.target.checked ? form.compare : '' })} />
                <span>I confirm this item was really sold at the previous price. If not, leave the previous price empty. We never show a crossed-out price that was not real.</span>
              </label>
              <label className="field">
                <span>Sizes — optional</span>
                <input value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} placeholder="e.g. S, M, L, XL" />
                <small>Separate with commas. Leave empty if size does not apply.</small>
              </label>
              <label className="field">
                <span>Colours / styles — optional</span>
                <input value={form.colors} onChange={(e) => setForm({ ...form, colors: e.target.value })} placeholder="e.g. Black, Brown, Gold" />
                <small>Separate with commas. Customers will pick one of each.</small>
              </label>

              <div className="field field-wide">
                <span>Product photos (up to 5)</span>
                <div className="upload-grid">
                  {form.images.map((src, i) => (
                    <div key={`${src}-${i}`} className="upload-item">
                      <img src={src} alt={`Product photo ${i + 1}`} />
                      {i === 0 && <span className="cover-tag">Cover</span>}
                      <button type="button" onClick={() => setForm({ ...form, images: form.images.filter((x) => x !== src) })} aria-label="Remove photo"><X size={14} /></button>
                    </div>
                  ))}
                  {form.images.length < 5 && (
                    <label className={`upload-add${uploading ? ' busy' : ''}`}>
                      {uploading ? <Spinner size={20} /> : <ImagePlus size={22} />}
                      <span>{uploading ? 'Uploading…' : 'Add photos'}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(e) => { uploadImages(e.target.files); e.target.value = ''; }} disabled={uploading} />
                    </label>
                  )}
                </div>
                <small>Clear photos on a plain background work best. JPG, PNG, WebP or GIF, up to 5MB each. The first photo is the cover.</small>
              </div>

              <div className="field-wide form-actions">
                <button type="submit" className="btn btn-primary btn-lg" disabled={formBusy || uploading}>
                  {formBusy ? <Spinner size={16} /> : <Upload size={17} />} {formBusy ? 'Saving…' : editing ? 'Save and send for approval' : 'Submit for approval'}
                </button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => { setTab('products'); setEditing(null); }}>Cancel</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {tab === 'orders' && (
        <div className="dash-body">
          <section className="panel" data-reveal>
            <div className="panel-head"><div><h2>Orders with your items</h2><p>You see only your own items in each order. Pickup and payment are handled by Omniseller.</p></div></div>
            {loading ? <div className="sk sk-line" style={{ height: 160 }} /> : orders.length === 0 ? (
              <EmptyState icon={<ReceiptText size={28} />} title="No orders yet" text="Orders that include your approved products will show up here with their pickup status." />
            ) : (
              <div className="order-list-simple">
                {orders.map((o) => (
                  <article key={o.id} className="vendor-order-card">
                    <div className="vendor-order-head">
                      <div><strong>{o.order_ref}</strong><span>{new Date(o.created_at.includes('T') ? o.created_at : o.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })} · Pickup: {o.pickup_name}</span></div>
                      <div className="order-badges"><StatusPill status={o.status} /><span className="pay-chip pay-test">{naira(o.vendor_subtotal)}</span></div>
                    </div>
                    <div className="vendor-order-items">
                      {(o.items || []).map((i) => (
                        <div key={i.id} className="vendor-order-item">
                          <span className="mini-cart-thumb"><ProductImage src={i.image} alt={i.title} /></span>
                          <div><strong>{i.title}</strong><small>{[i.size, i.color].filter(Boolean).join(' · ')}{i.size || i.color ? ' · ' : ''}Qty {i.qty} · {naira(i.price)} each</small></div>
                          <span>{naira(i.price * i.qty)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="vendor-order-foot">
                      <span>Customer: {o.customer_name}</span>
                      <span>Your items total: <strong>{naira(o.vendor_subtotal)}</strong></span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
