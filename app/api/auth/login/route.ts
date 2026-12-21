import { NextResponse } from 'next/server';
import { getDb, isAdminEmail } from '@/lib/db';
import { attachSessionCookie, createSession, jsonError, safeUser, verifyPassword } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) return jsonError('Enter your email and password.');

    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined;
    if (!row) return jsonError('Incorrect email or password.', 401);
    if (!row.active) return jsonError('This account is not active. Contact support.', 403);
    if (!row.password_hash) return jsonError('This account has no password yet. Contact support to set one.', 400);
    if (!verifyPassword(password, String(row.password_hash))) return jsonError('Incorrect email or password.', 401);
    if (isAdminEmail(email) && (row.role !== 'admin' || !row.active)) {
      db.prepare("UPDATE users SET role = 'admin', active = 1 WHERE id = ?").run(row.id);
      row.role = 'admin';
      row.active = 1;
    }

    const user = safeUser(row)!;
    const { token, expiresAt } = createSession(user.id);
    const res = NextResponse.json({ user });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (error) {
    console.error('login error', error);
    return jsonError('We could not sign you in. Please try again.', 500);
  }
}
