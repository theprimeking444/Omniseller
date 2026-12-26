import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { ninProviderReady, verifyNin } from '@/lib/nin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST: check the vendor's NIN from the personal details section.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.vendor_status === 'approved') return jsonError('Your NIN check is already done.', 400);
  try {
    const body = await request.json().catch(() => ({}));
    const nin = String(body.nin || '').replace(/\s+/g, '');
    const fullName = String(body.full_name || '').trim();
    if (!/^\d{11}$/.test(nin)) return jsonError('NIN must be 11 digits.');
    if (fullName.length < 3) return jsonError('Enter your full name first, as it appears on your NIN.');

    const result = await verifyNin(nin, fullName);
    const db = getDb();
    if (result.status === 'verified') {
      db.prepare("UPDATE users SET nin = ?, nin_status = 'verified' WHERE id = ?").run(nin, user.id);
    } else if (result.status === 'failed') {
      db.prepare("UPDATE users SET nin = ?, nin_status = 'failed' WHERE id = ?").run(nin, user.id);
    }
    return NextResponse.json({ ...result, providerReady: ninProviderReady() });
  } catch (error) {
    console.error('NIN verify route error', error);
    return jsonError('We could not check your NIN. Please try again.', 500);
  }
}
