'use client';

import React, { useState } from 'react';
import { ImagePlus, Save, X } from 'lucide-react';
import { useStore } from '../StoreContext';
import { Alert, Modal, Spinner } from '../ui';
import { TONES } from '@/lib/banners';
import { THEMES } from '@/lib/themes';
import type { Banner, Category, DeliveryLocation, PickupPoint, Product, Voucher } from '@/lib/types';

const CATEGORY_ICONS = ['Gem', 'SprayCan', 'Flower2', 'Scissors', 'Ribbon', 'Shirt', 'Footprints', 'Handbag', 'Watch', 'Glasses', 'ShoppingBag', 'Gift', 'Heart'];

async function uploadOne(file: File): Promise<{ url?: string; error?: string }> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) return { error: 'Use JPG, PNG, WebP or GIF images.' };
  if (file.size > 5 * 1024 * 1024) return { error: 'Each photo must be 5MB or less.' };
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: data.error || 'We could not upload that photo.' };
  return { url: data.url as string };
}

// ── Product editor ──────────────────────────────────────────────────────────
export function ProductModal({ item, categories, onClose, onSaved }: { item: Product | null; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const { toast } = useStore();
  const [title, setTitle] = useState(item?.title || '');
  const [categoryId, setCategoryId] = useState(String(item?.category_id || categories[0]?.id || ''));
  const [description, setDescription] = useState(item?.description || '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [compare, setCompare] = useState(item?.compare_at_price ? String(item.compare_at_price) : '');
  const [confirmed, setConfirmed] = useState(Boolean(item?.was_price_confirmed));
  const [stock, setStock] = useState(item ? String(item.stock) : '1');
  const [sizes, setSizes] = useState((item?.sizes || []).join(', '));
  const [colors, setColors] = useState((item?.colors || []).join(', '));
  const [images, setImages] = useState<string[]>(item?.images || []);
  const [isFlash, setIsFlash] = useState(Boolean(item?.is_flash));
  const [isTop, setIsTop] = useState(Boolean(item?.is_top));
  const [isNew, setIsNew] = useState(item ? Boolean(item.is_new) : true);
  const [status, setStatus] = useState(item?.status || 'approved');
  const [rejectReason, setRejectReason] = useState(item?.reject_reason || '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function upload(files: FileList | null) {
    if (!files || !files.length) return;
    setError('');
    setUploading(true);
    try {
      const room = 5 - images.length;
      const chosen = Array.from(files).slice(0, Math.max(0, room));
      if (files.length > room) toast('Up to 5 photos per product.', 'error');
      const added: string[] = [];
      for (const f of chosen) {
        const result = await uploadOne(f);
        if (result.error) setError(result.error);
        if (result.url) added.push(result.url);
      }
      if (added.length) setImages((prev) => [...prev, ...added].slice(0, 5));
    } finally {
      setUploading(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) return setError('Enter a product name.');
    if (!categoryId) return setError('Choose a category.');
    if (description.trim().length < 10) return setError('Write a description of at least 10 characters.');
    if (price === '' || Number(price) < 0) return setError('Enter a valid price in naira.');
    if (stock === '' || Number(stock) < 0) return setError('Enter a valid stock number.');
    if (!images.length) return setError('Add at least one product photo.');
    if (compare && !confirmed) return setError('Tick the box to confirm the item was really sold at the previous price, or clear the previous price.');
    if (confirmed && !compare) return setError('Enter the previous price, or untick the confirmation box.');
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        category_id: Number(categoryId),
        description: description.trim(),
        price: Number(price),
        compare_at_price: compare === '' ? null : Number(compare),
        was_price_confirmed: confirmed,
        stock: Number(stock),
        sizes,
        colors,
        images,
        is_flash: isFlash,
        is_top: isTop,
        is_new: isNew,
        ...(item ? { status, reject_reason: status === 'rejected' ? rejectReason : '' } : {}),
      };
      const res = await fetch(item ? `/api/products/${item.id}` : '/api/products', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not save the product.');
        return;
      }
      toast(item ? 'Product updated.' : 'Product added.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit product' : 'Add product'} wide>
      {error && <Alert tone="error">{error}</Alert>}
      <form className="form-grid" onSubmit={save}>
        <label className="field field-wide">
          <span>Product name</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        </label>
        <label className="field">
          <span>Category</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
            <option value="">Choose a category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Stock</span>
          <input type="number" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} />
        </label>
        <label className="field field-wide">
          <span>Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={5000} required />
        </label>
        <label className="field">
          <span>Price (₦)</span>
          <input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
        </label>
        <label className="field">
          <span>Previous price (₦, optional)</span>
          <input type="number" min={0} step={1} value={compare} onChange={(e) => setCompare(e.target.value)} placeholder="Only if really sold at this price" />
        </label>
        <label className="check-row field-wide">
          <input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); if (!e.target.checked) setCompare(''); }} />
          <span>This item was really sold at the previous price. A crossed-out price shows only when this is ticked and a previous price is entered.</span>
        </label>
        <label className="field">
          <span>Sizes (optional)</span>
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="e.g. S, M, L" />
        </label>
        <label className="field">
          <span>Colours / styles (optional)</span>
          <input value={colors} onChange={(e) => setColors(e.target.value)} placeholder="e.g. Black, Gold" />
        </label>

        <div className="field field-wide">
          <span>Product photos (up to 5)</span>
          <div className="upload-grid">
            {images.map((src, i) => (
              <div key={`${src}-${i}`} className="upload-item">
                <img src={src} alt={`Product photo ${i + 1}`} />
                {i === 0 && <span className="cover-tag">Cover</span>}
                <button type="button" onClick={() => setImages(images.filter((x) => x !== src))} aria-label="Remove photo"><X size={14} /></button>
              </div>
            ))}
            {images.length < 5 && (
              <label className={`upload-add${uploading ? ' busy' : ''}`}>
                {uploading ? <Spinner size={20} /> : <ImagePlus size={22} />}
                <span>{uploading ? 'Uploading…' : 'Add photos'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(e) => { upload(e.target.files); e.target.value = ''; }} disabled={uploading} />
              </label>
            )}
          </div>
        </div>

        <div className="field field-wide">
          <span>Listing type and placement</span>
          <div className="check-grid">
            <label className="check-row"><input type="checkbox" checked={isFlash} onChange={(e) => setIsFlash(e.target.checked)} /><span>Show in Flash Sales</span></label>
            <label className="check-row"><input type="checkbox" checked={isTop} onChange={(e) => setIsTop(e.target.checked)} /><span>Show in Top Sellers</span></label>
            <label className="check-row"><input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} /><span>Show in New Arrivals</span></label>
          </div>
        </div>

        {item && (
          <>
            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as Product['status'])}>
                <option value="approved">Approved (visible in store)</option>
                <option value="pending">Pending approval (hidden)</option>
                <option value="rejected">Rejected (hidden)</option>
              </select>
            </label>
            {status === 'rejected' && (
              <label className="field">
                <span>Reason for rejection (shown to vendor)</span>
                <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Photos are unclear. Add a well-lit cover photo." />
              </label>
            )}
          </>
        )}

        <div className="field-wide form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || uploading}><Save size={16} /> {busy ? 'Saving…' : item ? 'Save changes' : 'Add product'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Category editor ─────────────────────────────────────────────────────────
export function CategoryModal({ item, onClose, onSaved }: { item: Category | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useStore();
  const [name, setName] = useState(item?.name || '');
  const [icon, setIcon] = useState(item?.icon || 'ShoppingBag');
  const [sort, setSort] = useState(String(item?.sort ?? 20));
  const [active, setActive] = useState(item ? Boolean(item.active) : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(item ? `/api/categories/${item.id}` : '/api/categories', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, icon, sort: Number(sort), active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not save the category.');
      toast(item ? 'Category updated.' : 'Category added.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit category' : 'Add category'}>
      {error && <Alert tone="error">{error}</Alert>}
      <form className="form-stack" onSubmit={save}>
        <label className="field"><span>Category name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required /></label>
        <label className="field">
          <span>Round icon</span>
          <select value={icon} onChange={(e) => setIcon(e.target.value)}>
            {CATEGORY_ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        <label className="field"><span>Sort order (lower shows first)</span><input type="number" value={sort} onChange={(e) => setSort(e.target.value)} /></label>
        <label className="check-row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>Show this category in the store</span></label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save category'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Banner editor ───────────────────────────────────────────────────────────
export function BannerModal({ item, onClose, onSaved }: { item: Banner | null; onClose: () => void; onSaved: () => void }) {
  const { toast, theme } = useStore();
  const [eyebrow, setEyebrow] = useState(item?.eyebrow || '');
  const [title, setTitle] = useState(item?.title || '');
  const [subtitle, setSubtitle] = useState(item?.subtitle || '');
  const [ctaLabel, setCtaLabel] = useState(item?.cta_label || 'Shop now');
  const [ctaLink, setCtaLink] = useState(item?.cta_link || '/search');
  const [bannerTheme, setBannerTheme] = useState(item?.theme || theme);
  const [tone, setTone] = useState(item?.tone || 'orange');
  const [sort, setSort] = useState(String(item?.sort ?? 1));
  const [active, setActive] = useState(item ? Boolean(item.active) : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(item ? `/api/banners/${item.id}` : '/api/banners', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eyebrow, title, subtitle, cta_label: ctaLabel, cta_link: ctaLink, theme: bannerTheme, tone, sort: Number(sort), active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not save the banner.');
      toast(item ? 'Banner updated.' : 'Banner added.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit banner' : 'Add banner'} wide>
      {error && <Alert tone="error">{error}</Alert>}
      <div className={`banner-preview tone-${tone}`}>
        <small>{eyebrow || 'Small heading'}</small>
        <strong>{title || 'Your banner headline appears here'}</strong>
        <span>{subtitle || 'A short supporting line.'}</span>
        <em>{ctaLabel || 'Shop now'} →</em>
      </div>
      <form className="form-grid" onSubmit={save}>
        <label className="field field-wide"><span>Small heading</span><input value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} maxLength={60} placeholder="e.g. Christmas on Omniseller" /></label>
        <label className="field field-wide"><span>Headline</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required /></label>
        <label className="field field-wide"><span>Supporting text</span><textarea value={subtitle} onChange={(e) => setSubtitle(e.target.value)} rows={2} maxLength={300} /></label>
        <label className="field"><span>Button text</span><input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={40} /></label>
        <label className="field"><span>Button link</span><input value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} placeholder="/search?flash=1" required /></label>
        <label className="field">
          <span>Season / theme</span>
          <select value={bannerTheme} onChange={(e) => setBannerTheme(e.target.value)}>
            {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Colour</span>
          <select value={tone} onChange={(e) => setTone(e.target.value)}>
            {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="field"><span>Sort order</span><input type="number" value={sort} onChange={(e) => setSort(e.target.value)} /></label>
        <label className="check-row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>Active on the storefront</span></label>
        <div className="field-wide form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save banner'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Voucher editor ──────────────────────────────────────────────────────────
export function VoucherModal({ item, onClose, onSaved }: { item: Voucher | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useStore();
  const [code, setCode] = useState(item?.code || '');
  const [description, setDescription] = useState(item?.description || '');
  const [type, setType] = useState<'percent' | 'fixed'>(item?.type || 'percent');
  const [value, setValue] = useState(item ? String(item.value) : '10');
  const [minSpend, setMinSpend] = useState(item ? String(item.min_spend) : '0');
  const [maxDiscount, setMaxDiscount] = useState(item?.max_discount ? String(item.max_discount) : '');
  const [expires, setExpires] = useState(item?.expires_at || '');
  const [usageLimit, setUsageLimit] = useState(item?.usage_limit ? String(item.usage_limit) : '');
  const [active, setActive] = useState(item ? Boolean(item.active) : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(item ? `/api/vouchers/${item.id}` : '/api/vouchers', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          description,
          type,
          value: Number(value),
          min_spend: Number(minSpend) || 0,
          max_discount: type === 'percent' && maxDiscount ? Number(maxDiscount) : null,
          expires_at: expires || null,
          usage_limit: usageLimit ? Number(usageLimit) : null,
          active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not save the voucher.');
      toast(item ? 'Voucher updated.' : 'Voucher created.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit voucher' : 'Create voucher'} wide>
      {error && <Alert tone="error">{error}</Alert>}
      <form className="form-grid" onSubmit={save}>
        <label className="field"><span>Voucher code</span><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))} placeholder="e.g. XMAS10" maxLength={24} required /></label>
        <label className="field"><span>Short description (shown to customers)</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} placeholder="e.g. 10% off your first order" /></label>
        <label className="field">
          <span>Discount type</span>
          <select value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}>
            <option value="percent">Percentage off</option>
            <option value="fixed">Fixed naira amount off</option>
          </select>
        </label>
        <label className="field"><span>{type === 'percent' ? 'Percentage off (%)' : 'Amount off (₦)'}</span><input type="number" min={1} value={value} onChange={(e) => setValue(e.target.value)} required /></label>
        <label className="field"><span>Minimum spend (₦)</span><input type="number" min={0} value={minSpend} onChange={(e) => setMinSpend(e.target.value)} /></label>
        {type === 'percent' && <label className="field"><span>Maximum discount (₦, optional)</span><input type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder="e.g. 3000" /></label>}
        <label className="field"><span>Expiry date (optional)</span><input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
        <label className="field"><span>Total uses allowed (optional)</span><input type="number" min={1} value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Unlimited if empty" /></label>
        <label className="check-row field-wide"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>Voucher is active</span></label>
        <div className="field-wide form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save voucher'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Pickup point editor ─────────────────────────────────────────────────────
export function PickupModal({ item, onClose, onSaved }: { item: PickupPoint | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useStore();
  const [name, setName] = useState(item?.name || '');
  const [address, setAddress] = useState(item?.address || '');
  const [weekdayLabel, setWeekdayLabel] = useState(item?.weekday_label || 'Monday to Friday');
  const [weekdayOpen, setWeekdayOpen] = useState(item?.weekday_open || '10:00');
  const [weekdayClose, setWeekdayClose] = useState(item?.weekday_close || '18:00');
  const [saturdayLabel, setSaturdayLabel] = useState(item?.saturday_label || 'Saturday');
  const [saturdayOpen, setSaturdayOpen] = useState(item?.saturday_open || '10:00');
  const [saturdayClose, setSaturdayClose] = useState(item?.saturday_close || '16:00');
  const [sort, setSort] = useState(String(item?.sort ?? 5));
  const [active, setActive] = useState(item ? Boolean(item.active) : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(item ? `/api/pickup-points/${item.id}` : '/api/pickup-points', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, address,
          weekday_label: weekdayLabel, weekday_open: weekdayOpen, weekday_close: weekdayClose,
          saturday_label: saturdayLabel, saturday_open: saturdayOpen, saturday_close: saturdayClose,
          sort: Number(sort), active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not save the pickup point.');
      toast(item ? 'Pickup point updated.' : 'Pickup point added.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit pickup point' : 'Add pickup point'} wide>
      {error && <Alert tone="error">{error}</Alert>}
      <form className="form-grid" onSubmit={save}>
        <label className="field"><span>Pickup point name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. UNIPORT PICKUP" maxLength={60} required /></label>
        <label className="field"><span>Sort order</span><input type="number" value={sort} onChange={(e) => setSort(e.target.value)} /></label>
        <label className="field field-wide"><span>Full address</span><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Shop name, building, landmark" maxLength={200} required /></label>
        <label className="field"><span>Weekday label</span><input value={weekdayLabel} onChange={(e) => setWeekdayLabel(e.target.value)} /></label>
        <div className="field time-pair">
          <span>Weekday hours</span>
          <div><input type="time" value={weekdayOpen} onChange={(e) => setWeekdayOpen(e.target.value)} aria-label="Weekday opening time" /><em>to</em><input type="time" value={weekdayClose} onChange={(e) => setWeekdayClose(e.target.value)} aria-label="Weekday closing time" /></div>
        </div>
        <label className="field"><span>Saturday label</span><input value={saturdayLabel} onChange={(e) => setSaturdayLabel(e.target.value)} /></label>
        <div className="field time-pair">
          <span>Saturday hours</span>
          <div><input type="time" value={saturdayOpen} onChange={(e) => setSaturdayOpen(e.target.value)} aria-label="Saturday opening time" /><em>to</em><input type="time" value={saturdayClose} onChange={(e) => setSaturdayClose(e.target.value)} aria-label="Saturday closing time" /></div>
        </div>
        <label className="check-row field-wide"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>Customers can choose this pickup point</span></label>
        <div className="field-wide form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save pickup point'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Delivery area editor ────────────────────────────────────────────────────
export function DeliveryModal({ item, onClose, onSaved }: { item: DeliveryLocation | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useStore();
  const [zone, setZone] = useState(item?.zone || '');
  const [name, setName] = useState(item?.name || '');
  const [amount, setAmount] = useState(item ? String(item.amount) : '500');
  const [sort, setSort] = useState(String(item?.sort ?? 5));
  const [active, setActive] = useState(item ? Boolean(item.active) : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError('Enter the delivery area name.');
    if (amount === '' || Number(amount) < 0) return setError('Enter the delivery charge in naira, for example 500.');
    setBusy(true);
    try {
      const res = await fetch(item ? `/api/delivery-locations/${item.id}` : '/api/delivery-locations', {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zone: zone.trim(), name: name.trim(), amount: Number(amount), active, sort: Number(sort) || 0 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not save the delivery area.');
      toast(item ? 'Delivery area updated.' : 'Delivery area added.');
      onSaved();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit delivery area' : 'Add delivery area'}>
      {error && <Alert tone="error">{error}</Alert>}
      <form className="form-grid" onSubmit={save}>
        <label className="field field-wide"><span>Zone</span><input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="e.g. Zone 1 · 0-5 km" maxLength={60} /><small>Areas in the same zone show together at checkout, with the charge for that zone.</small></label>
        <label className="field field-wide"><span>Area or location name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Choba" maxLength={80} required /><small>Shown to customers at checkout. Delivery is within Port Harcourt only.</small></label>
        <label className="field"><span>Delivery charge (₦)</span><input type="number" min={0} step={50} value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
        <label className="field"><span>Sort order</span><input type="number" value={sort} onChange={(e) => setSort(e.target.value)} /></label>
        <label className="check-row field-wide"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>Customers can choose this delivery area</span></label>
        <div className="field-wide form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save delivery area'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Vendor suspend or reactivate ────────────────────────────────────────────
export function VendorAccessModal({ vendor, onClose, onDone }: { vendor: { id: number; name: string; active: number }; onClose: () => void; onDone: () => void }) {
  const { toast } = useStore();
  const suspending = Boolean(vendor.active);
  const word = suspending ? 'SUSPEND' : 'REACTIVATE';
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setError('');
    if (typed.trim() !== word) return setError(`Type ${word} in capital letters to confirm.`);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${vendor.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !suspending, confirm: typed.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'We could not update this vendor.');
      toast(suspending ? `${vendor.name} is now suspended.` : `${vendor.name} is active again.`);
      onDone();
      onClose();
    } catch {
      setError('We could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={suspending ? 'Suspend this vendor?' : 'Reactivate this vendor?'}>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="field" style={{ gap: 12 }}>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
          {suspending
            ? `Are you sure you want to suspend ${vendor.name}? This vendor will be signed out and cannot sign in until you reactivate the account.`
            : `Are you sure you want to reactivate ${vendor.name}? This vendor can sign in and sell again.`}
        </p>
        <label className="field">
          <span>Type {word} in capital letters to confirm</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={word} autoComplete="off" autoCapitalize="characters" />
        </label>
        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={confirm}>
            {busy ? 'Please wait…' : suspending ? 'Suspend vendor' : 'Reactivate vendor'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}
