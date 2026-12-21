import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError, safeUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    if (name.length < 2 || name.length > 80) return jsonError('Enter your full name.');
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) return jsonError('Enter a valid phone number.');
    const db = getDb();
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone || null, user.id);
    const updated = safeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>);
    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('profile error', error);
    return jsonError('We could not save your details.', 500);
  }
}
