import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, jsonError, safeUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Registration fee (naira). It covers the manual NIN and ID check done by an admin.
const VENDOR_FEE = 500;

// GET: the signed-in user's vendor application, so the form can show saved details.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown> | undefined;
  return NextResponse.json({ application: row || null, fee: VENDOR_FEE });
}

// POST: submit (or re-submit after a rejection) a vendor application.
// Phase 1: personal details, NIN, ID photo, bank details, selfie.
// Phase 2: store name, city and address.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  if (user.role === 'admin') return jsonError('Admin accounts already have full access. Use the admin dashboard.', 400);
  if (user.vendor_status === 'approved') return jsonError('Your store is already approved.', 400);
  if (user.vendor_status === 'pending') return jsonError('Your application is already waiting for an admin.', 400);

  try {
    const body = await request.json();
    const str = (key: string) => String(body[key] ?? '').trim();
    const fullName = str('full_name');
    const phone = str('phone');
    const nin = str('nin').replace(/\s+/g, '');
    const idDocument = str('id_document');
    const bankName = str('bank_name');
    const bankAccountName = str('bank_account_name');
    const bankAccountNo = str('bank_account_no').replace(/\s+/g, '');
    const selfie = str('selfie');
    const storeName = str('store_name');
    const city = str('city');
    const address = str('address');
    const vendorType = str('vendor_type') === 'corporate' ? 'corporate' : 'individual';
    const cac = str('cac');

    if (fullName.length < 3) return jsonError('Phase 1: enter your full name as it appears on your NIN.');
    if (!/^[0-9+\-\s]{7,20}$/.test(phone)) return jsonError('Phase 1: enter a valid phone number.');
    if (!/^\d{11}$/.test(nin)) return jsonError('Phase 1: NIN must be 11 digits.');
    if (!idDocument) return jsonError('Phase 1: upload a photo of your NIN slip or valid ID.');
    if (!['OPay', 'PalmPay'].includes(bankName)) return jsonError('Phase 1: choose OPay or PalmPay.');
    if (bankAccountName.length < 3) return jsonError('Phase 1: enter the account name on your bank account.');
    if (!/^\d{10,11}$/.test(bankAccountNo)) return jsonError('Phase 1: enter a valid account number.');
    if (!selfie) return jsonError('Phase 1: add a clear selfie photo of your face.');
    if (storeName.length < 2 || storeName.length > 40) return jsonError('Phase 2: enter your store name (2 to 40 characters).');
    if (city.length < 2) return jsonError('Phase 2: enter your city or town.');
    if (address.length < 6) return jsonError('Phase 2: enter your full address.');
    if (vendorType === 'corporate' && cac.length < 3) return jsonError('Phase 2: enter your CAC registration number.');

    const db = getDb();
    const taken = db
      .prepare('SELECT id FROM users WHERE lower(store_name) = lower(?) AND id != ?')
      .get(storeName, user.id) as { id: number } | undefined;
    if (taken) return jsonError('That store name is already in use. Pick another one.');

    db.prepare(
      `UPDATE users SET
        vendor_full_name = ?, vendor_phone = ?, phone = COALESCE(NULLIF(phone, ''), ?),
        nin = ?, nin_status = 'pending', id_document = ?, bank_name = ?, bank_account_name = ?, bank_account_no = ?,
        vendor_selfie = ?, store_name = ?, vendor_city = ?, vendor_address = ?,
        vendor_type = ?, vendor_cac = ?, vendor_status = 'pending', vendor_applied_at = datetime('now'), vendor_note = NULL
       WHERE id = ?`,
    ).run(fullName, phone, phone, nin, idDocument, bankName, bankAccountName, bankAccountNo, selfie, storeName, city, address, vendorType, vendorType === 'corporate' ? cac : null, user.id);

    const updated = safeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>);
    return NextResponse.json({ user: updated, message: 'Application sent. An admin will check your details and approve or reject it.' });
  } catch (error) {
    console.error('vendor apply error', error);
    return jsonError('We could not send your application. Please try again.', 500);
  }
}
