import { getSetting, setSetting } from './db';

export type SocialLinks = {
  whatsapp: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  x: string;
};

export const SOCIAL_LABELS: Record<keyof SocialLinks, string> = {
  whatsapp: 'WhatsApp Channel',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  x: 'X (Twitter)',
};

export const DEFAULT_SOCIALS: SocialLinks = {
  whatsapp: 'https://whatsapp.com/channel/0029VbABEn6FcovzR9HeDg06',
  instagram: '',
  tiktok: '',
  facebook: '',
  x: '',
};

function cleanUrl(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw.slice(0, 300);
  if (/^[\w.-]+\.[a-z]{2,}\//i.test(raw)) return `https://${raw}`.slice(0, 300);
  return '';
}

export function getSocialLinks(): SocialLinks {
  try {
    const raw = getSetting('social_links', '');
    if (!raw) return { ...DEFAULT_SOCIALS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      whatsapp: cleanUrl(parsed.whatsapp),
      instagram: cleanUrl(parsed.instagram),
      tiktok: cleanUrl(parsed.tiktok),
      facebook: cleanUrl(parsed.facebook),
      x: cleanUrl(parsed.x),
    };
  } catch {
    return { ...DEFAULT_SOCIALS };
  }
}

export function saveSocialLinks(body: Record<string, unknown>): SocialLinks {
  const next: SocialLinks = {
    whatsapp: cleanUrl(body.whatsapp),
    instagram: cleanUrl(body.instagram),
    tiktok: cleanUrl(body.tiktok),
    facebook: cleanUrl(body.facebook),
    x: cleanUrl(body.x),
  };
  for (const key of Object.keys(next) as (keyof SocialLinks)[]) {
    const raw = String(body[key] ?? '').trim();
    if (raw && !next[key]) throw new Error(`Enter a full link for ${SOCIAL_LABELS[key]}, starting with https://`);
  }
  setSetting('social_links', JSON.stringify(next));
  return next;
}
