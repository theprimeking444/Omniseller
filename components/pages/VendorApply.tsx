'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, Ban, CircleCheck, Clock, IdCard, ImagePlus, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../StoreContext';
import AuthForm from '../AuthForm';
import { Alert, AppLink, EmptyState, Spinner } from '../ui';

const FEE = 500;

type AppForm = {
  full_name: string;
  phone: string;
  nin: string;
  id_document: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_no: string;
  selfie: string;
  store_name: string;
  city: string;
  address: string;
  vendor_type: 'individual' | 'corporate';
  cac: string;
};

const EMPTY: AppForm = {
  full_name: '', phone: '', nin: '', id_document: '', bank_name: '', bank_account_name: '', bank_account_no: '', selfie: '',
  store_name: '', city: '', address: '', vendor_type: 'individual', cac: '',
};

function UploadBox({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (url: string) => void }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Use a JPG, PNG, WebP or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The photo must be 5MB or less.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not upload that photo.');
        return;
      }
      onChange(data.url);
      toast(`${label} added.`);
    } catch {
      setError('Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <span>{label}</span>
      {value ? (
        <div className="vendor-upload-done">
          <img src={value} alt={label} />
          <div><strong><CircleCheck size={15} /> Photo added</strong><small>{hint}</small></div>
          <label className="btn btn-outline btn-xs">Change<input type="file" accept="image/*" onChange={upload} hidden /></label>
        </div>
      ) : (
        <label className={`vendor-upload${busy ? ' busy' : ''}`}>
          {busy ? <Spinner size={18} /> : <ImagePlus size={20} />}
          <span>{busy ? 'Uploading…' : 'Tap to add a photo'}</span>
          <small>{hint}</small>
          <input type="file" accept="image/*" onChange={upload} disabled={busy} hidden />
        </label>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

// Vendor gate for /vendor:
// - visitors choose "Create Vendor Account" or "View my Dashboard" (sign in)
// - signed-in users with no vendor store see the two-phase application
// - pending / rejected users see their state (rejected users can apply again)
export default function VendorApply({ onApproved }: { onApproved?: () => void } = {}) {
  const { user, authReady, refreshUser, toast, bump } = useStore();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [form, setForm] = useState<AppForm>(EMPTY);
  const [phase, setPhase] = useState<1 | 2>(1);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ninBusy, setNinBusy] = useState(false);
  const [ninNote, setNinNote] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch('/api/vendor/apply', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data.application) return;
        const a = data.application as Record<string, unknown>;
        setForm((f) => ({
          ...f,
          full_name: String(a.vendor_full_name || '') || f.full_name || user.name || '',
          phone: String(a.vendor_phone || a.phone || '') || f.phone || user.phone || '',
          nin: String(a.nin || ''),
          id_document: String(a.id_document || ''),
          bank_name: String(a.bank_name || ''),
          bank_account_name: String(a.bank_account_name || ''),
          bank_account_no: String(a.bank_account_no || ''),
          selfie: String(a.vendor_selfie || ''),
          store_name: String(a.store_name || ''),
          city: String(a.vendor_city || ''),
          address: String(a.vendor_address || ''),
          vendor_type: a.vendor_type === 'corporate' ? 'corporate' : 'individual',
          cac: String(a.vendor_cac || ''),
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!authReady) {
    return <div className="container page-pad"><div className="sk sk-line" style={{ width: '100%', height: 260 }} /></div>;
  }

  // ── Visitor: pick "Create Vendor Account" or "View my Dashboard" ──────────
  if (!user) {
    return (
      <div className="container page-pad">
        <div className="vendor-landing">
          <div className="vendor-pitch" data-reveal>
            <span className="eyebrow">Vendor dashboard</span>
            <h1>Your goods. Your store name.</h1>
            <p className="lead">Apply to become a vendor in two short steps. An admin checks your details and approves or rejects your application. After approval, you add goods with photos, prices and the exact stock you have.</p>
            <ul className="vendor-benefits">
              <li><span><IdCard size={19} /></span><div><strong>Step 1: who you are</strong><p>Full Name, Phone, NIN, and a clear selfie.</p></div></li>
              <li><span><Store size={19} /></span><div><strong>Step 2: your store</strong><p>Store Name, Your City, Store Address, and your OPay or PalmPay account.</p></div></li>
              <li><span><ShieldCheck size={19} /></span><div><strong>Admin approval</strong><p>An admin approves or rejects your application. Only approved vendors can list goods, and new listings are checked too.</p></div></li>
            </ul>
            <div className="vendor-pitch-note"><Store size={17} /> Omniseller charges 8.5% of every sale from your items. Ads charges are separate.</div>
          </div>
          <div className="vendor-auth-card" data-reveal>
            <div className="auth-head">
              <h2>{authMode === 'login' ? 'View my Dashboard' : 'Create Vendor Account'}</h2>
              <p>{authMode === 'login' ? 'Sign in with your Omniseller account. Approved vendors go straight to their dashboard.' : 'Create your account, then fill in your vendor application.'}</p>
            </div>
            <div className="inline-actions" style={{ marginBottom: 14 }}>
              <button type="button" className={`btn ${authMode === 'signup' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAuthMode('signup')}>Create Vendor Account</button>
              <button type="button" className={`btn ${authMode === 'login' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAuthMode('login')}>View my Dashboard</button>
            </div>
            <AuthForm
              mode={authMode}
              onModeChange={setAuthMode}
              next="/vendor"
              showHeading={false}
              onSuccess={async (u) => {
                await refreshUser();
                bump();
                if (u.vendor_status === 'approved') toast('Welcome back to your vendor dashboard.');
                else toast('Signed in. Continue your vendor application below.');
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (user.vendor_status === 'approved') {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<Store size={30} />}
          title="Your vendor dashboard is open"
          text="Your store is approved."
          action={<button type="button" className="btn btn-primary" onClick={() => { onApproved?.(); refreshUser(); bump(); }}>View my Dashboard <ArrowRight size={16} /></button>}
        />
      </div>
    );
  }

  if (user.vendor_status === 'pending') {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={<Clock size={30} />}
          title="Your vendor application is waiting for admin approval"
          text="An admin will check your NIN, ID photo, selfie and bank details and approve or reject your application. When it is approved, your vendor dashboard opens here."
          action={
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={async () => { await refreshUser(); toast('Checked again.'); }}><Clock size={16} /> Check again</button>
              <AppLink href="/" className="btn btn-outline">Back to the store</AppLink>
            </div>
          }
        />
      </div>
    );
  }

  const rejected = user.vendor_status === 'rejected';

  function patch(key: keyof AppForm, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function nextPhase(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.full_name.trim().length < 3) return setError('Enter your full name as it appears on your NIN.');
    if (!/^[0-9+\-\s]{7,20}$/.test(form.phone.trim())) return setError('Enter a valid phone number.');
    if (!/^\d{11}$/.test(form.nin.replace(/\s+/g, ''))) return setError('NIN must be 11 digits.');
    if (!form.id_document) return setError('Add a photo of your NIN slip or valid ID.');
    if (!['OPay', 'PalmPay'].includes(form.bank_name)) return setError('Choose OPay or PalmPay.');
    if (form.bank_account_name.trim().length < 3) return setError('Enter the account name on your bank account.');
    if (!/^\d{10,11}$/.test(form.bank_account_no.replace(/\s+/g, ''))) return setError('Enter a valid account number.');
    if (!form.selfie) return setError('Add a clear selfie photo of your face.');
    setPhase(2);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function checkNin() {
    setError('');
    setNinNote(null);
    const nin = form.nin.replace(/\s+/g, '');
    if (!/^\d{11}$/.test(nin)) return setError('NIN must be 11 digits.');
    if (form.full_name.trim().length < 3) return setError('Enter your full name as it appears on your NIN first.');
    setNinBusy(true);
    try {
      const res = await fetch('/api/vendor/verify-nin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nin, full_name: form.full_name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNinNote({ tone: 'error', text: data.error || 'We could not check your NIN.' });
        return;
      }
      setNinNote({ tone: data.status === 'verified' ? 'ok' : data.status === 'failed' ? 'error' : 'info', text: String(data.message || '') });
      if (data.status === 'verified') await refreshUser();
    } catch {
      setNinNote({ tone: 'error', text: 'We could not reach the server. Check your connection and try again.' });
    } finally {
      setNinBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.store_name.trim().length < 2) return setError('Enter your store name.');
    if (form.city.trim().length < 2) return setError('Enter your city or town.');
    if (form.address.trim().length < 6) return setError('Enter your full address.');
    if (form.vendor_type === 'corporate' && form.cac.trim().length < 3) return setError('Enter your CAC registration number.');
    setBusy(true);
    try {
      const res = await fetch('/api/vendor/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not send your application.');
        return;
      }
      await refreshUser();
      bump();
      toast('Application sent. An admin will approve or reject it.');
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-pad">
      <div className="page-head">
        <span className="eyebrow">Vendor application</span>
        <h1>Open your store on Omniseller</h1>
        <p>Signed in as {user.email}. Fill in your personal details and store details. Your vendor dashboard opens once an admin approves your application.</p>
      </div>

      {rejected && (
        <div style={{ marginBottom: 18 }}>
          <Alert tone="error">
            Your last application was rejected. Check your details below and send it again. Contact support@omniseller.ng if you need help.
          </Alert>
        </div>
      )}

      {!started && !rejected ? (
        <div className="vendor-steps">
          <section className="account-card" data-reveal>
            <h2><IdCard size={19} /> Phase 1: Personal details and check</h2>
            <ul className="vendor-benefits">
              <li><span><ShieldCheck size={19} /></span><div><strong>Full name, phone and NIN</strong><p>Your date of birth is already inside your NIN, so we do not ask for it again.</p></div></li>
              <li><span><CircleCheck size={19} /></span><div><strong>Why we ask for your NIN</strong><p>We work with vendors we have not met face to face. Your NIN, ID photo and selfie let us confirm that every vendor is a real person. This protects buyers and stops fraud on the marketplace.</p></div></li>
              <li><span><Store size={19} /></span><div><strong>Bank details</strong><p>Your OPay or PalmPay account name and number, so we can cross-check the name against your NIN.</p></div></li>
            </ul>
            <p className="summary-help">Registration fee: <strong>₦{FEE.toLocaleString('en-NG')}</strong>, paid once. It covers the identity check (an NIN check costs about ₦400) and is collected before your store goes live.</p>
            <p className="summary-help">Omniseller charges <strong>8.5%</strong> of every sale from your items. This fee covers maintenance, bank charges and other running costs. Ads charges are separate.</p>
            <button type="button" className="btn btn-primary" onClick={() => setStarted(true)}>Start my application <ArrowRight size={16} /></button>
          </section>
        </div>
      ) : (
        <div className="vendor-apply-layout">
          <div className="vendor-phase-tabs">
            <span className={phase === 1 ? 'on' : 'done'}><b>1</b> Personal details and check</span>
            <i />
            <span className={phase === 2 ? 'on' : ''}><b>2</b> Store and location</span>
          </div>

          {error && <div style={{ marginBottom: 14 }}><Alert tone="error">{error}</Alert></div>}

          {phase === 1 ? (
            <form className="account-card" onSubmit={nextPhase} noValidate>
              <div className="account-card-head">
                <h2><IdCard size={19} /> Phase 1: Personal details</h2>
                <p>Use the exact name on your NIN. An admin compares these details with your ID photo and selfie.</p>
              </div>
              <div className="form-grid">
                <label className="field">
                  <span>Full name (as on your NIN)</span>
                  <input value={form.full_name} onChange={(e) => patch('full_name', e.target.value)} autoComplete="name" placeholder="e.g. Ada Okafor" required />
                </label>
                <label className="field">
                  <span>Phone number</span>
                  <input type="tel" value={form.phone} onChange={(e) => patch('phone', e.target.value)} autoComplete="tel" placeholder="0803 123 4567" required />
                </label>
                <div className="field field-wide">
                  <span>NIN (11 digits)</span>
                  <div className="inline-actions">
                    <input inputMode="numeric" value={form.nin} onChange={(e) => patch('nin', e.target.value.replace(/[^\d\s]/g, '').slice(0, 13))} placeholder="12345678901" required style={{ flex: 1, minWidth: 180 }} />
                    <button type="button" className="btn btn-outline btn-sm" onClick={checkNin} disabled={ninBusy}>
                      {ninBusy ? <Spinner size={14} /> : <ShieldCheck size={15} />} {ninBusy ? 'Checking…' : 'Verify my NIN'}
                    </button>
                  </div>
                  <small>We need your NIN because we work with vendors we have not met in person. It confirms you are a real person and protects buyers from fraud. Your date of birth is inside your NIN, so we do not ask for it again.</small>
                  {user.nin_status === 'verified' && !ninNote && <Alert tone="ok">Your NIN is verified.</Alert>}
                  {ninNote && <Alert tone={ninNote.tone === 'ok' ? 'ok' : ninNote.tone === 'error' ? 'error' : 'info'}>{ninNote.text}</Alert>}
                </div>
                <div className="field field-wide">
                  <span>Email</span>
                  <input value={user.email} disabled />
                </div>
                <UploadBox label="Photo of your NIN slip or valid ID" hint="A clear photo. All four corners must show." value={form.id_document} onChange={(url) => patch('id_document', url)} />
                <UploadBox label="Selfie photo" hint="Your face, in good light. No filter or cap." value={form.selfie} onChange={(url) => patch('selfie', url)} />
                <label className="field">
                  <span>Bank</span>
                  <select value={form.bank_name} onChange={(e) => patch('bank_name', e.target.value)} required>
                    <option value="">Choose OPay or PalmPay</option>
                    <option value="OPay">OPay</option>
                    <option value="PalmPay">PalmPay</option>
                  </select>
                </label>
                <label className="field">
                  <span>Account name</span>
                  <input value={form.bank_account_name} onChange={(e) => patch('bank_account_name', e.target.value)} placeholder="Name on the account" required />
                </label>
                <label className="field">
                  <span>Account number</span>
                  <input inputMode="numeric" value={form.bank_account_no} onChange={(e) => patch('bank_account_no', e.target.value.replace(/[^\d\s]/g, '').slice(0, 12))} placeholder="10 or 11 digits" required />
                </label>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">Next: store details <ArrowRight size={16} /></button>
              </div>
            </form>
          ) : (
            <form className="account-card" onSubmit={submit} noValidate>
              <div className="account-card-head">
                <h2><Store size={19} /> Phase 2: Store and location</h2>
                <p>This is what buyers see. Choose a name you are proud of, like “Charisa Store”.</p>
              </div>
              <div className="form-grid">
                <label className="field field-wide">
                  <span>Store name</span>
                  <input value={form.store_name} onChange={(e) => patch('store_name', e.target.value)} maxLength={40} placeholder="e.g. Charisa Store" required />
                  <small>Shown on your listings so buyers can search by store.</small>
                </label>
                <label className="field">
                  <span>City or town</span>
                  <input value={form.city} onChange={(e) => patch('city', e.target.value)} placeholder="e.g. Port Harcourt" required />
                </label>
                <label className="field">
                  <span>Business type</span>
                  <select value={form.vendor_type} onChange={(e) => patch('vendor_type', e.target.value)}>
                    <option value="individual">Individual (my NIN)</option>
                    <option value="corporate">Registered company (CAC)</option>
                  </select>
                </label>
                {form.vendor_type === 'corporate' && (
                  <label className="field field-wide">
                    <span>CAC registration number</span>
                    <input value={form.cac} onChange={(e) => patch('cac', e.target.value)} placeholder="RC number" required />
                    <small>Your company can later take over verification from your personal account. Keep the same phone number.</small>
                  </label>
                )}
                <label className="field field-wide">
                  <span>Current address</span>
                  <textarea value={form.address} onChange={(e) => patch('address', e.target.value)} rows={3} placeholder="Street, area, city" required />
                </label>
              </div>
              <div className="vendor-pitch-note"><ShieldCheck size={17} /> List only goods you really have, with the exact quantity in stock. Wrong stock causes overselling and cancelled orders.</div>
              <p className="summary-help">Registration fee: <strong>₦{FEE.toLocaleString('en-NG')}</strong> once. An admin checks your NIN, ID photo, selfie and bank details, then approves or rejects your application. Omniseller charges <strong>8.5%</strong> of each sale from your items for maintenance, bank charges and other running costs. Ads charges are separate.</p>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setPhase(1); window.scrollTo({ top: 0, behavior: 'auto' }); }}>Back</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <Spinner size={16} /> : null}{busy ? 'Sending…' : 'Send application'}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
