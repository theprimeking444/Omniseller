import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, hashPassword, jsonError, verifyPassword } from '@/lib/auth';

export const runtime = 'nodejs';

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const body = await request.json();
    const current = String(body.current_password || '');
    const next = String(body.new_password || '');
    if (next.length < 8) return jsonError('Your new password must have at least 8 characters.');
    const db = getDb();
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string | null };
    if (row.password_hash && !verifyPassword(current, row.password_hash)) {
      return jsonError('Your current password is not correct.', 400);
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('password error', error);
    return jsonError('We could not change your password.', 500);
  }
}
