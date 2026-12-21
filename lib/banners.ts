import { THEME_IDS } from './themes';

export const TONES = ['orange', 'dark', 'cream', 'green', 'red', 'gold', 'rose', 'lilac', 'blue', 'black'];

export function validateBanner(body: Record<string, unknown>, existing?: Record<string, unknown>) {
  const pick = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : existing ? existing[key] : fallback);
  const title = String(pick('title', '')).trim();
  const eyebrow = String(pick('eyebrow', '')).trim();
  const subtitle = String(pick('subtitle', '')).trim();
  const cta_label = String(pick('cta_label', 'Shop now')).trim();
  const cta_link = String(pick('cta_link', '/search')).trim();
  const theme = String(pick('theme', 'default'));
  const tone = String(pick('tone', 'orange'));
  const active = pick('active', 1) ? 1 : 0;
  const sort = Number.isFinite(Number(pick('sort', 0))) ? Math.round(Number(pick('sort', 0))) : 0;
  if (title.length < 3 || title.length > 120) return { error: 'Enter a banner title between 3 and 120 characters.' };
  if (subtitle.length > 300) return { error: 'Keep the subtitle under 300 characters.' };
  if (eyebrow.length > 60) return { error: 'Keep the small heading under 60 characters.' };
  if (cta_label.length > 40) return { error: 'Keep the button text under 40 characters.' };
  if (!THEME_IDS.includes(theme as (typeof THEME_IDS)[number])) return { error: 'Choose a valid theme for this banner.' };
  if (!TONES.includes(tone)) return { error: 'Choose a valid banner colour.' };
  if (!cta_link.startsWith('/')) return { error: 'The button link must be a path inside the site, for example /search.' };
  return { data: { eyebrow, title, subtitle, cta_label: cta_label || 'Shop now', cta_link, theme, tone, active, sort } };
}
