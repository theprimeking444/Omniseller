import { NextResponse } from 'next/server';
import { envAdminEmails, getDb, listAdminEmails } from '@/lib/db';
import { getCurrentUser, isEmail, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  return NextResponse.json({ admins: listAdminEmails() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!isEmail(email)) return jsonError('Enter a valid email address.');
    const db = getDb();
    if (envAdminEmails().includes(email) || db.prepare('SELECT 1 FROM admin_emails WHERE lower(email) = ?').get(email)) {
      return jsonError('That email is already an admin.', 409);
    }
    db.prepare('INSERT INTO admin_emails (email, added_by) VALUES (?, ?)').run(email, user.email);
    // If the person already has an account, give it admin access now.
    db.prepare("UPDATE users SET role = 'admin', active = 1 WHERE lower(email) = ?").run(email);
    return NextResponse.json({ admins: listAdminEmails(), message: `${email} is now an admin.` }, { status: 201 });
  } catch (error) {
    console.error('admin add error', error);
    return jsonError('We could not add that admin. Please try again.', 500);
  }
}
