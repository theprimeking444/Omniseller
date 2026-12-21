import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR } from '@/lib/db';

export const runtime = 'nodejs';

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

export async function GET(_request: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(name)) return new NextResponse('Not found', { status: 404 });
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, name));
    const ext = name.split('.').pop()!.toLowerCase();
    return new NextResponse(new Uint8Array(data), {
      headers: { 'Content-Type': MIME[ext], 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
