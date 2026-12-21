import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getCurrentUser, jsonError } from '@/lib/auth';
import { UPLOAD_DIR } from '@/lib/db';

export const runtime = 'nodejs';

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError('Please sign in first.', 401);
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return jsonError('Choose an image to upload.');
    const ext = TYPES[file.type];
    if (!ext) return jsonError('Use a JPG, PNG, WebP or GIF image.');
    if (file.size > 5 * 1024 * 1024) return jsonError('Each image must be 5MB or less.');
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), new Uint8Array(await file.arrayBuffer()));
    return NextResponse.json({ url: `/api/uploads/${name}` });
  } catch (error) {
    console.error('upload error', error);
    return jsonError('We could not upload that image.', 500);
  }
}
