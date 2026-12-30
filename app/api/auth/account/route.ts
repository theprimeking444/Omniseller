import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { clearSessionCookie, destroySession, getCurrentUser, getSessionToken, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';

// Delete the signed-in account. The customer must type DELETE to confirm.
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.role === 'admin') return jsonError('Admin accounts cannot be deleted here.', 400);
  try {
    const body = await request.json().catch(() => ({}));
    if (String(body.confirm || '').trim().toUpperCase() !== 'DELETE') {
      return jsonError('Type DELETE to confirm.');
    }
    const db = getDb();
    const token = await getSessionToken();
    // Remove everything that belongs to this account so it is gone for good.
    db.transaction(() => {
      db.prepare('DELETE FROM orders WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM reviews WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM products WHERE vendor_id = ?').run(user.id);
      db.prepare('DELETE FROM item_requests WHERE user_id = ? OR lower(email) = lower(?)').run(user.id, user.email);
      db.prepare('DELETE FROM wishlist WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    })();
    destroySession(token);
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (error) {
    console.error('account delete error', error);
    return jsonError('We could not delete your account. Please try again.', 500);
  }
}
