import { NextResponse } from 'next/server';
import { getSetting, setSetting } from '@/lib/db';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { THEME_IDS } from '@/lib/themes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const theme = getSetting('theme', 'christmas');
  return NextResponse.json({
    theme: THEME_IDS.includes(theme as (typeof THEME_IDS)[number]) ? theme : 'christmas',
    paystackEnabled: Boolean((process.env.PAYSTACK_SECRET_KEY || '').trim()),
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const theme = String(body.theme || '');
    if (!THEME_IDS.includes(theme as (typeof THEME_IDS)[number])) return jsonError('Choose a valid theme.');
    setSetting('theme', theme);
    return NextResponse.json({ theme });
  } catch (error) {
    console.error('settings update error', error);
    return jsonError('We could not change the theme.', 500);
  }
}
