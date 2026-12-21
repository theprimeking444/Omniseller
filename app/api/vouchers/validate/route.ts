import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { jsonError } from '@/lib/auth';
import { voucherDiscount, voucherProblem } from '@/lib/vouchers';
import type { Voucher } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body.code || '').trim().toUpperCase();
    const subtotal = Math.max(0, Math.round(Number(body.subtotal) || 0));
    if (!code) return jsonError('Enter a voucher code.');
    const voucher = getDb().prepare('SELECT * FROM vouchers WHERE code = ?').get(code) as Voucher | undefined;
    if (!voucher) return jsonError('We could not find that voucher code.', 404);
    const problem = voucherProblem(voucher, subtotal);
    if (problem) return jsonError(problem, 400);
    return NextResponse.json({ voucher: { code: voucher.code, description: voucher.description, type: voucher.type, value: voucher.value }, discount: voucherDiscount(voucher, subtotal) });
  } catch (error) {
    console.error('voucher validate error', error);
    return jsonError('We could not check that voucher.', 500);
  }
}
