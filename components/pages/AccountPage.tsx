'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ChevronRight, CircleHelp, Heart, KeyRound, LogOut, MessageSquareText, Package, ShieldCheck, Store, Ticket, Trash2, UserRound,
} from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, AvatarImage, EmptyState, Modal, Spinner } from '../ui';
import { formatDate } from '@/lib/format';

export default function AccountPage() {
  const { user, authReady, refreshUser, logout, openAuth, wishlist, toast, bump } = useStore();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleteErr, setDeleteErr] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  async function deleteAccount() {
    setDeleteErr('');
    if (deleteText.trim().toUpperCase() !== 'DELETE') {
      setDeleteErr('Type DELETE in capital letters to confirm.');
      return;
    }
    setDeleteBusy(true);
    try {
      const res = await fetch('/api/auth/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: deleteText }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteErr(data.error || 'We could not delete your account.');
        return;
      }
      setDeleteOpen(false);
      toast('Your account was deleted.');
      await logout();
    } catch {
      setDeleteErr('We could not reach the server. Please try again.');
    } finally {
      setDeleteBusy(false);
    }
  }

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      return;
    }
    fetch('/api/reviews/pending', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => setPendingCount((data.items || []).length))
      .catch(() => {});
  }, [user]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setProfileBusy(true);
    try {
      const res = await fetch('/api/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileErr(data.error || 'We could not save your details.');
        return;
      }
      await refreshUser();
      setProfileMsg('Your details are saved.');
      toast('Profile updated.');
    } catch {
      setProfileErr('We could not reach the server. Please try again.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPw.length < 8) {
      setPwErr('Your new password must have at least 8 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwErr('The two new passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch('/api/auth/password', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password: currentPw, new_password: newPw }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwErr(data.error || 'We could not change your password.');
        return;
      }
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg('Your password has been changed.');
      toast('Password changed.');
    } catch {
      setPwErr('We could not reach the server. Please try again.');
    } finally {
      setPwBusy(false);
    }
  }

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 180 }} /></div>;
  }

  if (!user) {
    return (
      <div className="container page-pad">
        <div className="page-head center">
          <span className="eyebrow">Your Omniseller</span>
          <h1>Sign in to your account</h1>
          <p>See your orders, wishlist, reviews and vouchers in one place.</p>
        </div>
        <div className="account-auth-card" data-reveal>
          <AuthForm
            mode={authMode}
            onModeChange={setAuthMode}
            next="/account"
            showHeading={false}
            onSuccess={async () => {
              await refreshUser();
              bump();
              toast('Welcome to your account.');
            }}
          />
        </div>
      </div>
    );
  }

  const roleLabel = user.role === 'admin' ? 'Administrator' : user.vendor_status === 'approved' ? 'Customer and Vendor' : 'Customer';

  return (
    <div className="container page-pad">
      <div className="account-hero" data-reveal>
        <div className="account-identity">
          <AvatarImage src={user.picture} name={user.name} size={72} />
          <div>
            <span className="eyebrow">{roleLabel} account</span>
            <h1>Hello, {user.name.split(' ')[0]}</h1>
            <p>{user.email}{user.created_at ? ` · Joined ${formatDate(user.created_at)}` : ''}</p>
          </div>
        </div>
        <div className="account-hero-actions">
          <AppLink href="/search" className="btn btn-primary">Shop now</AppLink>
          {user.vendor_status === 'approved' && <AppLink href="/vendor" className="btn btn-dark"><Store size={17} /> View my Dashboard</AppLink>}
          {user.role === 'admin' && <AppLink href="/admin" className="btn btn-dark"><ShieldCheck size={17} /> Admin dashboard</AppLink>}
          {user.role !== 'admin' && user.vendor_status !== 'approved' && (
            <AppLink href="/vendor" className="btn btn-outline"><Store size={17} /> {user.vendor_status === 'pending' ? 'Vendor application pending' : 'Become a vendor'}</AppLink>
          )}
          <button type="button" className="btn btn-outline" onClick={logout}><LogOut size={16} /> Sign out</button>
        </div>
      </div>

      <div className="account-grid">
        <div className="account-main">
          <div className="quick-grid" data-reveal>
            <AppLink href="/orders" className="quick-card">
              <span className="quick-icon"><Package size={22} /></span>
              <div><strong>Your orders</strong><small>Track pickups and confirm collection</small></div>
              <ChevronRight size={18} />
            </AppLink>
            <AppLink href="/wishlist" className="quick-card">
              <span className="quick-icon"><Heart size={22} /></span>
              <div><strong>Wishlist</strong><small>{wishlist.length ? `${wishlist.length} saved ${wishlist.length === 1 ? 'item' : 'items'}` : 'Save items to buy later'}</small></div>
              <ChevronRight size={18} />
            </AppLink>
            <AppLink href="/reviews" className="quick-card">
              <span className="quick-icon"><MessageSquareText size={22} /></span>
              <div><strong>Pending reviews</strong><small>{pendingCount ? `${pendingCount} ${pendingCount === 1 ? 'item is' : 'items are'} waiting` : 'Review the items you collected'}</small></div>
              <ChevronRight size={18} />
            </AppLink>
            <AppLink href="/vouchers" className="quick-card">
              <span className="quick-icon"><Ticket size={22} /></span>
              <div><strong>Vouchers</strong><small>See codes you can use today</small></div>
              <ChevronRight size={18} />
            </AppLink>
            <AppLink href="/help" className="quick-card">
              <span className="quick-icon"><CircleHelp size={22} /></span>
              <div><strong>Help</strong><small>Pickup answers and support</small></div>
              <ChevronRight size={18} />
            </AppLink>
            {user.vendor_status === 'approved' ? (
              <AppLink href="/vendor" className="quick-card">
                <span className="quick-icon"><Store size={22} /></span>
                <div><strong>Vendor dashboard</strong><small>Manage your goods and vendor orders</small></div>
                <ChevronRight size={18} />
              </AppLink>
            ) : (
              <AppLink href="/vendor" className="quick-card">
                <span className="quick-icon"><Store size={22} /></span>
                <div>
                  <strong>{user.vendor_status === 'pending' ? 'Vendor application' : 'Sell on Omniseller'}</strong>
                  <small>{user.vendor_status === 'pending' ? 'Waiting for admin approval' : 'Apply to sell your goods on Omniseller'}</small>
                </div>
                <ChevronRight size={18} />
              </AppLink>
            )}
          </div>

          <section className="account-card" data-reveal>
            <div className="account-card-head">
              <h2><UserRound size={19} /> Profile details</h2>
              <p>Used on receipts and pickup updates.</p>
            </div>
            <form onSubmit={saveProfile} className="form-grid">
              <label className="field">
                <span>Full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} />
              </label>
              <label className="field">
                <span>Phone number</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0803 123 4567" />
              </label>
              <label className="field field-wide">
                <span>Email address</span>
                <input value={user.email} disabled />
                <small>Email cannot be changed here. Contact support if you need to update it.</small>
              </label>
              <div className="field-wide form-actions">
                {profileErr && <Alert tone="error">{profileErr}</Alert>}
                {profileMsg && <Alert tone="ok">{profileMsg}</Alert>}
                <button type="submit" className="btn btn-primary" disabled={profileBusy}>{profileBusy ? <Spinner size={16} /> : null}{profileBusy ? 'Saving…' : 'Save changes'}</button>
              </div>
            </form>
          </section>

          <section className="account-card" data-reveal>
            <div className="account-card-head">
              <h2><KeyRound size={19} /> Change password</h2>
              <p>Use at least 8 characters. You sign in with your email and password.</p>
            </div>
            <form onSubmit={savePassword} className="form-grid">
              <label className="field field-wide">
                <span>Current password</span>
                <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" placeholder="Your current password" />
              </label>
              <label className="field">
                <span>New password</span>
                <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" required minLength={8} />
              </label>
              <label className="field">
                <span>Confirm new password</span>
                <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="new-password" required minLength={8} />
              </label>
              <div className="field-wide form-actions">
                {pwErr && <Alert tone="error">{pwErr}</Alert>}
                {pwMsg && <Alert tone="ok">{pwMsg}</Alert>}
                <button type="submit" className="btn btn-dark" disabled={pwBusy}>{pwBusy ? <Spinner size={16} /> : null}{pwBusy ? 'Updating…' : 'Update password'}</button>
              </div>
            </form>
          </section>
          {user.role !== 'admin' && (
            <section className="account-card danger-zone" data-reveal>
              <div className="account-card-head">
                <h2><Trash2 size={19} /> Delete account</h2>
                <p>This removes your account, orders, reviews, listings, wishlist and saved details for good. It cannot be undone.</p>
              </div>
              <button type="button" className="btn btn-outline danger" onClick={() => { setDeleteErr(''); setDeleteText(''); setDeleteOpen(true); }}><Trash2 size={16} /> Delete my account</button>
            </section>
          )}
        </div>

        <aside className="account-side">
          <div className="summary-card" data-reveal>
            <h3>Signed in as</h3>
            <div className="account-mini">
              <AvatarImage src={user.picture} name={user.name} size={46} />
              <div><strong>{user.name}</strong><span>{user.email}</span></div>
            </div>
            <div className="account-role-note">{roleLabel} access</div>
            <p className="summary-help">Your account holds your shopping, plus your vendor dashboard once an admin approves your store. Sellers see only the orders that include their goods.</p>
          </div>
        </aside>
      </div>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete my account">
        <div className="delete-account-modal">
          <p>This is permanent. Your account, orders, reviews, listings, wishlist and saved details will be removed.</p>
          <p>Type <strong>DELETE</strong> below to confirm.</p>
          <label className="field">
            <span>Type DELETE to confirm</span>
            <input value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" autoComplete="off" />
          </label>
          {deleteErr && <Alert tone="error">{deleteErr}</Alert>}
          <div className="cart-remove-actions">
            <button type="button" className="btn btn-outline" onClick={() => setDeleteOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary danger-fill" disabled={deleteBusy || deleteText.trim().toUpperCase() !== 'DELETE'} onClick={deleteAccount}>
              {deleteBusy ? <Spinner size={16} /> : <Trash2 size={16} />} {deleteBusy ? 'Deleting…' : 'Delete my account'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
