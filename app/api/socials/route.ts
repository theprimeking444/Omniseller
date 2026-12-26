import { NextResponse } from 'next/server';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { getSocialLinks, saveSocialLinks } from '@/lib/socials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ links: getSocialLinks() });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return jsonError('Admin access is required.', 403);
  try {
    const body = await request.json();
    const links = saveSocialLinks(body || {});
    return NextResponse.json({ links });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'We could not save the links.', 400);
  }
}
