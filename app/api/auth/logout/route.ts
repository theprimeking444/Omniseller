import { NextResponse } from 'next/server';
import { clearSessionCookie, destroySession, getSessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST() {
  const token = await getSessionToken();
  destroySession(token);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
