import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { emailReady, sendMail } from '@/lib/mail';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };
type RequestRow = {
  id: number; user_id: number | null; name: string; email: string; title: string; status: string;
  notify_email: number; admin_note: string | null;
};

async function notifyAvailable(row: RequestRow, note: string): Promise<boolean> {
  if (!emailReady()) return false;
  const line = note ? ` A note from our team: ${note}` : '';
  const html = `<p>Hello ${row.name || 'there'},</p><p>Good news. The item you asked for, “${row.title}”, is now available on Omniseller.${line}</p><p>Search for it on the store or ask us on WhatsApp.</p><p>Omniseller</p>`;
  const text = `Hello ${row.name || 'there'},\n\nGood news. The item you asked for, "${row.title}", is now available on Omniseller.${line}\n\nOmniseller`;
  return sendMail(row.email, `“${row.title}” is now available on Omniseller`, html, text);
}

export async function PATCH(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const { id } = await ctx.params;
    const db = getDb();
    const row = db.prepare('SELECT * FROM item_requests WHERE id = ?').get(Number(id)) as RequestRow | undefined;
    if (!row) return jsonError('Request not found.', 404);
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');

    // The customer turns on browser notifications right after sending the request.
    if (action === 'enable_browser') {
      const mine = (row.user_id && row.user_id === user.id) || row.email.toLowerCase() === user.email.toLowerCase();
      if (!mine) return jsonError('You cannot change this request.', 403);
      db.prepare('UPDATE item_requests SET notify_browser = 1, notify_email = 1 WHERE id = ?').run(row.id);
      return NextResponse.json({ request: db.prepare('SELECT * FROM item_requests WHERE id = ?').get(row.id) });
    }

    if (user.role !== 'admin') return jsonError('Admin access is required.', 403);

    if (action === 'available' || action === 'closed' || action === 'open') {
      const note = String(body.note || '').trim().slice(0, 300);
      const status = action === 'available' ? 'available' : action === 'closed' ? 'closed' : 'open';
      let emailed = false;
      if (status === 'available') {
        db.prepare('UPDATE item_requests SET status = ?, admin_note = ?, notified_at = ? WHERE id = ?').run(status, note || null, new Date().toISOString().slice(0, 19).replace('T', ' '), row.id);
        if (row.notify_email) emailed = await notifyAvailable(row, note);
      } else {
        db.prepare('UPDATE item_requests SET status = ?, admin_note = ? WHERE id = ?').run(status, note || null, row.id);
      }
      return NextResponse.json({ request: db.prepare('SELECT * FROM item_requests WHERE id = ?').get(row.id), emailed });
    }
    return jsonError('Choose a valid action.');
  } catch (error) {
    console.error('item request update error', error);
    return jsonError('We could not update this request.', 500);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const { id } = await ctx.params;
    getDb().prepare('DELETE FROM item_requests WHERE id = ?').run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('item request delete error', error);
    return jsonError('We could not delete this request.', 500);
  }
}
