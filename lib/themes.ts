export type ThemeId =
  | 'christmas'
  | 'newyear'
  | 'valentine'
  | 'easter'
  | 'sallah'
  | 'school'
  | 'independence'
  | 'blackfriday'
  | 'default';

export const THEMES: {
  id: ThemeId;
  name: string;
  blurb: string;
  greeting: string;
  symbol: string;
  accent: string;
}[] = [
  { id: 'christmas', name: 'Christmas', blurb: 'Snow, gifts and warm festive banners', greeting: 'Christmas gifts, picked with care', symbol: '🎄', accent: '#1F6B4A' },
  { id: 'newyear', name: 'New Year', blurb: 'Fresh starts and bright offers', greeting: 'A fresh start, beautifully picked', symbol: '○', accent: '#B8862E' },
  { id: 'valentine', name: 'Valentine', blurb: 'Soft pinks and little love notes', greeting: 'Gifts for the ones you love', symbol: '♥', accent: '#C23B5A' },
  { id: 'easter', name: 'Easter', blurb: 'Pastel tones and spring energy', greeting: 'Sweet finds for the Easter season', symbol: '🌷', accent: '#7C8F4E' },
  { id: 'sallah', name: 'Sallah', blurb: 'Golden tones and generous gifting', greeting: 'Celebrate Sallah with thoughtful gifts', symbol: '☾', accent: '#1F6B4A' },
  { id: 'school', name: 'Back to School', blurb: 'Campus-ready style and essentials', greeting: 'Campus season starts here', symbol: '✏️', accent: '#2C5FA8' },
  { id: 'independence', name: 'Independence Day', blurb: 'Green, white and Nigerian pride', greeting: 'Proudly Nigerian. Proudly yours.', symbol: '●', accent: '#0E7A45' },
  { id: 'blackfriday', name: 'Black Friday', blurb: 'Bold dark deals and bright prices', greeting: 'Black Friday. Bigger, bolder finds.', symbol: '⚡', accent: '#111111' },
  { id: 'default', name: 'Default', blurb: 'Everyday Omniseller look', greeting: 'Good finds. Fair prices. One pickup.', symbol: '●', accent: '#BE5210' },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export function getTheme(id: string | null | undefined) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
