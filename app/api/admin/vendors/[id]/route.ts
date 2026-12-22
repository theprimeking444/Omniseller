import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

// Approve or reject a vendor application. A vendor cannot list goods until approved.
export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const target = db.prepare('SELECT id, name, vendor_status FROM users WHERE id = ?').get(Number(id)) as
      | { id: number; name: string; vendor_status: string | null }
      | undefined;
    if (!target || !target.vendor_status) return jsonError('Vendor application not found.', 404);
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');
    if (action === 'approve') {
      // Approval also confirms the NIN check, since an admin has seen the NIN, ID and selfie.
      db.prepare("UPDATE users SET vendor_status = 'approved', active = 1, nin_status = 'verified' WHERE id = ?").run(target.id);
      return NextResponse.json({ message: `${target.name} can now list goods.` });
    }
    if (action === 'reject') {
      db.prepare("UPDATE users SET vendor_status = 'rejected', nin_status = 'failed' WHERE id = ?").run(target.id);
      return NextResponse.json({ message: `${target.name} was not approved as a vendor.` });
    }
    return jsonError('Choose approve or reject.');
  } catch (error) {
    console.error('vendor approval error', error);
    return jsonError('We could not update this vendor.', 500);
  }
}
