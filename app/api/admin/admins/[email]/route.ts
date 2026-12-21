import { NextResponse } from 'next/server';
import { envAdminEmails, getDb, listAdminEmails } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ email: string }> };

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { email: raw } = await ctx.params;
    const email = decodeURIComponent(raw || '').trim().toLowerCase();
    if (!email) return jsonError('Choose an admin to remove.');
    if (email === user.email.toLowerCase()) return jsonError('You cannot remove your own admin access.', 400);
    if (envAdminEmails().includes(email)) return jsonError('This admin email comes from the server settings. Remove it there.', 400);
    const db = getDb();
    const info = db.prepare('DELETE FROM admin_emails WHERE lower(email) = ?').run(email);
    if (info.changes === 0) return jsonError('That email is not in the added admin list.', 404);
    db.prepare("UPDATE users SET role = 'customer' WHERE lower(email) = ? AND role = 'admin'").run(email);
    return NextResponse.json({ admins: listAdminEmails(), message: `${email} is no longer an admin.` });
  } catch (error) {
    console.error('admin remove error', error);
    return jsonError('We could not remove that admin. Please try again.', 500);
  }
}
