import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { hashPassword, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function findReset(token: string): { token_hash: string; user_id: number; active: number } | undefined {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return undefined;
  return getDb()
    .prepare(
      `SELECT r.token_hash, r.user_id, u.active
       FROM password_resets r JOIN users u ON u.id = r.user_id
       WHERE r.token_hash = ? AND r.expires_at > datetime('now')`,
    )
    .get(hashToken(token)) as { token_hash: string; user_id: number; active: number } | undefined;
}

// GET: check that a reset link is still valid before the page shows the form.
export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get('token') || '';
    const row = findReset(token);
    return NextResponse.json({ valid: Boolean(row && row.active) });
  } catch (error) {
    console.error('reset password check error', error);
    return jsonError('We could not check this link. Please try again.', 500);
  }
}

// POST: set the new password. The link works once. All old sessions end.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = String(body.token || '');
    const password = String(body.password || '');
    if (password.length < 8) return jsonError('Your new password must have at least 8 characters.');
    const row = findReset(token);
    if (!row || !row.active) return jsonError('This reset link is invalid or has expired. Ask for a new one.', 400);

    const db = getDb();
    db.transaction(() => {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.user_id);
      db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.user_id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
    })();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('reset password error', error);
    return jsonError('We could not reset your password. Please try again.', 500);
  }
}
