import { NextResponse } from 'next/server';
import { getDb, isAdminEmail } from '@/lib/db';
import { attachSessionCookie, createSession, hashPassword, isEmail, jsonError, safeUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const password = String(body.password || '');
    const role = isAdminEmail(email) ? 'admin' : body.role === 'vendor' ? 'vendor' : 'customer';

    if (name.length < 2 || name.length > 80) return jsonError('Enter your full name.');
    if (!isEmail(email)) return jsonError('Enter a valid email address.');
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) return jsonError('Enter a valid phone number.');
    if (password.length < 8) return jsonError('Your password must have at least 8 characters.');

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return jsonError('An account with this email already exists. Try signing in.', 409);

    // New vendor accounts wait for admin approval before they can list goods.
    const vendorStatus = role === 'vendor' ? 'pending' : null;
    const info = db
      .prepare('INSERT INTO users (name, email, phone, password_hash, role, vendor_status) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, email, phone || null, hashPassword(password), role, vendorStatus);
    const user = safeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>);
    const { token, expiresAt } = createSession(user!.id);
    const res = NextResponse.json({ user });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (error) {
    console.error('register error', error);
    return jsonError('We could not create your account. Please try again.', 500);
  }
}
