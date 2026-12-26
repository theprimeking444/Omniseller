'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react';
import { useStore, type AuthMode } from './StoreContext';
import { Alert, Spinner } from './ui';
import type { User } from '@/lib/types';

export default function AuthForm({
  mode,
  onModeChange,
  role = 'customer',
  onSuccess,
  onForgot,
  showHeading = true,
}: {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  next?: string;
  role?: 'customer' | 'vendor';
  onSuccess: (user: User) => void;
  onForgot?: () => void;
  showHeading?: boolean;
}) {
  const { toast, navigate } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, phone, password, role };
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        return;
      }
      toast(mode === 'login' ? 'Welcome back.' : 'Your account is ready.');
      onSuccess(data.user as User);
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const heading = mode === 'login' ? 'Welcome back' : role === 'vendor' ? 'Open your vendor account' : 'Create your account';
  const sub = mode === 'login' ? 'Sign in to check out, track orders and write reviews.' : role === 'vendor' ? 'Send your vendor application. An admin will accept it before you can add goods.' : 'Create an account to check out, track orders and write reviews.';

  return (
    <div className="auth-form">
      {showHeading && (
        <div className="auth-head">
          <h2>{heading}</h2>
          <p>{sub}</p>
        </div>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <form onSubmit={submit} className="form-stack" noValidate>
        {mode === 'signup' && (
          <label className="field">
            <span>{role === 'vendor' ? 'Business or brand name' : 'Full name'}</span>
            <div className="input-icon">
              <UserRound size={17} />
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={role === 'vendor' ? 'e.g. Ada Styles' : 'e.g. Ada Okafor'} autoComplete="name" required minLength={2} />
            </div>
          </label>
        )}
        <label className="field">
          <span>Email address</span>
          <div className="input-icon">
            <Mail size={17} />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </div>
        </label>
        {mode === 'signup' && (
          <label className="field">
            <span>Phone number {role === 'vendor' ? '' : '(optional)'}</span>
            <div className="input-icon">
              <Phone size={17} />
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" autoComplete="tel" required={role === 'vendor'} />
            </div>
          </label>
        )}
        <label className="field">
          <span>Password</span>
          <div className="input-icon">
            <Lock size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'signup' ? 8 : undefined}
            />
            <button type="button" className="input-reveal" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>
        {mode === 'login' && (
          <div style={{ textAlign: 'right', marginTop: -6 }}>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                if (onForgot) onForgot();
                else navigate('/forgot-password');
              }}
            >
              Forgot password?
            </button>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <Spinner /> : null}
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : role === 'vendor' ? 'Create vendor account' : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">
        {mode === 'login' ? 'New to Omniseller?' : 'Already have an account?'}{' '}
        <button type="button" className="link-btn" onClick={() => onModeChange(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Create an account' : 'Sign in instead'}
        </button>
      </p>
    </div>
  );
}
