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
    const orders = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id = ?').get(user.id) as { n: number };
    if (orders.n > 0) {
      return jsonError('This account has order records, so it cannot be deleted automatically. Contact support@omniseller.ng and we will remove it for you.', 409);
    }
    if (user.vendor_status === 'approved') {
      const live = db.prepare("SELECT COUNT(*) AS n FROM products WHERE vendor_id = ? AND status = 'approved'").get(user.id) as { n: number };
      if (live.n > 0) return jsonError('Move or remove your live products before you delete your account.', 409);
    }
    const token = await getSessionToken();
    destroySession(token);
    db.prepare("UPDATE products SET vendor_id = NULL WHERE vendor_id = ?").run(user.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (error) {
    console.error('account delete error', error);
    return jsonError('We could not delete your account. Please try again.', 500);
  }
}
