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
    const target = db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(Number(id)) as
      | { id: number; name: string; role: string }
      | undefined;
    if (!target || target.role !== 'vendor') return jsonError('Vendor account not found.', 404);
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');
    if (action === 'approve') {
      db.prepare("UPDATE users SET vendor_status = 'approved', active = 1 WHERE id = ?").run(target.id);
      return NextResponse.json({ message: `${target.name} can now list goods.` });
    }
    if (action === 'reject') {
      db.prepare("UPDATE users SET vendor_status = 'rejected' WHERE id = ?").run(target.id);
      return NextResponse.json({ message: `${target.name} was not approved as a vendor.` });
    }
    return jsonError('Choose approve or reject.');
  } catch (error) {
    console.error('vendor approval error', error);
    return jsonError('We could not update this vendor.', 500);
  }
}
