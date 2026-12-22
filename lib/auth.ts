import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb, isAdminEmail } from './db';
import type { User } from './types';

export const SESSION_COOKIE = 'os_session';
const SESSION_DAYS = 30;

export type DbUser = User & { password_hash?: string | null };

export function safeUser(row: Record<string, unknown> | undefined | null): User | null {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : null,
    role: row.role as User['role'],
    // One account can be a buyer and a vendor. vendor_status says if the vendor room is open.
    vendor_status: (row.vendor_status as User['vendor_status']) || (row.role === 'vendor' ? 'pending' : null),
    store_name: row.store_name ? String(row.store_name) : null,
    nin_status: row.nin_status ? String(row.nin_status) : null,
    vendor_fee_paid: Number(row.vendor_fee_paid || 0),
    picture: row.picture ? String(row.picture) : null,
    active: row.active === undefined ? 1 : Number(row.active),
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string | null | undefined): boolean {
  if (!hash) return false;
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

export function createSession(userId: number): { token: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  getDb()
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, userId, expiresAt.toISOString().slice(0, 19).replace('T', ' '));
  return { token, expiresAt };
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: Date) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function destroySession(token: string | undefined) {
  if (token) getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export async function getSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

export async function getCurrentUser(): Promise<User | null> {
  const token = await getSessionToken();
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now') AND u.active = 1`,
    )
    .get(token) as Record<string, unknown> | undefined;
  const user = safeUser(row);
  // An admin can add any email as admin. Promote that account at once, so /admin opens for it.
  if (user && user.role !== 'admin' && isAdminEmail(user.email)) {
    db.prepare("UPDATE users SET role = 'admin', active = 1 WHERE id = ?").run(user.id);
    user.role = 'admin';
  }
  return user;
}

export function getBaseUrl(request: Request): string {
  const env = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/$/, '');
  if (env) return env;
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  return `${proto}://${host}`;
}

export function cleanNext(next: string | null | undefined, fallback = '/'): string {
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  return next;
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function generateOrderCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateOrderRef(): string {
  return 'OS-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
}
