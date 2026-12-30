'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bell, Package, Send } from 'lucide-react';
import { useStore } from '../StoreContext';
import { Alert, AppLink, Spinner } from '../ui';
import { formatDate, naira } from '@/lib/format';

type ItemRequest = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  title: string;
  details: string;
  budget: number | null;
  notify_email: number;
  notify_browser: number;
  status: 'open' | 'available' | 'closed';
  admin_note: string | null;
  created_at: string;
};

function statusLabel(status: string): { text: string; tone: 'ok' | 'info' | 'error' } {
  if (status === 'available') return { text: 'Available now', tone: 'ok' };
  if (status === 'closed') return { text: 'Closed', tone: 'error' };
  return { text: 'We are looking for it', tone: 'info' };
}

export default function RequestItemPage() {
  const { user, authReady, toast, query } = useStore();
  const [title, setTitle] = useState(() => query.get('name') || '');
  const [details, setDetails] = useState('');
  const [budget, setBudget] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ title: string; email: string; browser: 'on' | 'email' } | null>(null);
  const [requests, setRequests] = useState<ItemRequest[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  useEffect(() => {
    const fromSearch = query.get('name');
    if (fromSearch) setTitle((v) => v || fromSearch);
  }, [query]);

  useEffect(() => {
    if (!user) return;
    setName((v) => v || user.name || '');
    setEmail((v) => v || user.email || '');
    setPhone((v) => v || user.phone || '');
  }, [user]);

  const loadRequests = useCallback(async () => {
    if (!user) {
      setRequests([]);
      setLoadingList(false);
      return;
    }
    try {
      const res = await fetch('/api/item-requests', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      setRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch {
      /* the list simply stays empty */
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    loadRequests();
  }, [authReady, loadRequests]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setDone(null);
    if (title.trim().length < 3) {
      setError('Tell us the item you want.');
      return;
    }
    if (details.trim().length < 3) {
      setError('Add details: size, colour, brand, or where you saw it.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address so we can reach you.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/item-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          details: details.trim(),
          budget: budget.trim() === '' ? '' : Number(budget),
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          notify,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not send your request. Please try again.');
        return;
      }
      let browser: 'on' | 'email' = 'email';
      if (notify) {
        // Ask for browser notifications right after the request. If the customer
        // says no, or the browser cannot show them, the email carries the news.
        try {
          if (typeof window !== 'undefined' && 'Notification' in window) {
            let permission = Notification.permission;
            if (permission === 'default') permission = await Notification.requestPermission();
            if (permission === 'granted' && data.request?.id) {
              const patch = await fetch(`/api/item-requests/${data.request.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'enable_browser' }),
              });
              if (patch.ok) browser = 'on';
            }
          }
        } catch {
          /* fall back to email */
        }
      }
      setDone({ title: title.trim(), email: email.trim(), browser });
      toast(notify ? 'Request sent. We will tell you when the item is available.' : 'Request sent.');
      setTitle('');
      setDetails('');
      setBudget('');
      await loadRequests();
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Ask and we will find it</span>
        <h1>Couldn&apos;t find an item you want? Request for it here.</h1>
        <p>Tell us what you are looking for. We will tell you when it is available on Omniseller.</p>
      </div>

      {done && (
        <div style={{ marginBottom: 18 }}>
          <Alert tone="ok">
            <strong>Request sent for “{done.title}”.</strong>{' '}
            {done.browser === 'on'
              ? `Browser notifications are on. You will also get an email at ${done.email} when it is available.`
              : `We will send an email to ${done.email} when it is available.`}
          </Alert>
        </div>
      )}
      {error && <div style={{ marginBottom: 14 }}><Alert tone="error">{error}</Alert></div>}

      <div className="login-layout">
        <section className="account-card" data-reveal>
          <div className="account-card-head">
            <h2><Package size={19} /> Request an item</h2>
            <p>Give as much detail as you can: brand, size, colour or a short note.</p>
          </div>
          <form className="form-grid" onSubmit={submit} noValidate>
            <label className="field field-wide">
              <span>Item you want</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Black air fryer 4.5L" required />
            </label>
            <label className="field field-wide">
              <span>Details</span>
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={1000} placeholder="Size, colour, brand, or where you saw it" required />
            </label>
            <label className="field">
              <span>Budget (₦) — optional</span>
              <input type="number" min={0} step={100} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 15000" />
            </label>
            <label className="field">
              <span>Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </label>
            <label className="field">
              <span>Email address</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
            </label>
            <label className="field">
              <span>Phone number — optional</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0803 123 4567" />
            </label>
            <label className="check-row field-wide">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
              <span>Notify me as soon as this item is available. We ask for browser notifications after you send the request. If you decline, we send an email instead.</span>
            </label>
            <div className="field-wide form-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <Spinner size={16} /> : <Send size={16} />} {busy ? 'Sending…' : 'Send request'}
              </button>
            </div>
          </form>
        </section>

        <aside className="summary-card" data-reveal>
          <h3><Bell size={17} /> Your requests</h3>
          {!user ? (
            <p className="summary-help">Sign in to see your item requests here. You can still send a request as a guest with your email address.</p>
          ) : loadingList ? (
            <div className="sk sk-line" style={{ height: 80 }} />
          ) : requests.length === 0 ? (
            <p className="summary-help">You have not asked for any item yet.</p>
          ) : (
            <div className="mini-cart-list">
              {requests.map((r) => {
                const st = statusLabel(r.status);
                return (
                  <div key={r.id} className="mini-cart-row">
                    <div>
                      <strong>{r.title}</strong>
                      <small>Sent {formatDate(r.created_at)}{r.budget ? ` · Budget ${naira(r.budget)}` : ''} · {st.text}{r.admin_note ? ` · ${r.admin_note}` : ''}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <AppLink href="/search" className="btn btn-outline btn-block btn-sm">Keep shopping <ArrowRight size={15} /></AppLink>
        </aside>
      </div>
    </div>
  );
}
