import { getDb } from './db';
import { cleanArray } from './format';

export type ProductFields = {
  title: string;
  description: string;
  category_id: number;
  price: number;
  compare_at_price: number | null;
  was_price_confirmed: number;
  stock: number;
  sizes: string[];
  colors: string[];
  images: string[];
  is_sample: number;
  is_flash: number;
  is_top: number;
  is_new: number;
};

function toInt(value: unknown, fallback = NaN): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function flag(value: unknown, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

function validImage(src: string): boolean {
  return src.startsWith('https://') || src.startsWith('http://') || src.startsWith('/api/uploads/') || src.startsWith('/');
}

export function parseProductInput(
  body: Record<string, unknown>,
  opts: { isAdmin: boolean; existing?: Record<string, unknown> },
): { error?: string; data?: ProductFields } {
  const ex = opts.existing;
  const prev = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : ex ? ex[key] : fallback);

  const title = String(prev('title', '')).trim();
  const description = String(prev('description', '')).trim();
  const category_id = toInt(prev('category_id', NaN));
  const price = toInt(prev('price', NaN));
  const stock = toInt(prev('stock', 0));
  const rawCompare = prev('compare_at_price', null);
  const compareAt = rawCompare === null || rawCompare === '' || rawCompare === undefined ? null : toInt(rawCompare, NaN);
  let confirmed = flag(prev('was_price_confirmed', 0), 0);
  const sizes = cleanArray(prev('sizes', []));
  const colors = cleanArray(prev('colors', []));
  const images = cleanArray(prev('images', [])).filter(validImage);

  if (title.length < 2 || title.length > 120) return { error: 'Enter a product name between 2 and 120 characters.' };
  if (description.length < 10) return { error: 'Write a description of at least 10 characters.' };
  if (description.length > 5000) return { error: 'Keep the description under 5,000 characters.' };
  if (!Number.isFinite(category_id) || !getDb().prepare('SELECT 1 FROM categories WHERE id = ?').get(category_id)) {
    return { error: 'Choose a valid category.' };
  }
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) return { error: 'Enter a valid price in naira.' };
  if (!Number.isFinite(stock) || stock < 0 || stock > 100_000) return { error: 'Enter a valid stock number.' };
  if (!opts.isAdmin && images.length === 0) return { error: 'Add at least one product photo.' };
  if (images.length === 0) return { error: 'Add at least one product photo.' };
  if (compareAt !== null && (!Number.isFinite(compareAt) || compareAt <= price)) {
    return { error: 'Previous price must be higher than the current price. Leave it empty if there is no real previous price.' };
  }

  let compareFinal: number | null = null;
  if (confirmed && compareAt !== null && Number.isFinite(compareAt) && compareAt > price) {
    compareFinal = compareAt;
  } else {
    confirmed = 0;
    compareFinal = null;
  }

  const existingSample = ex ? Number(ex.is_sample) : 0;
  const is_sample = opts.isAdmin ? flag(prev('is_sample', existingSample), 0) : existingSample;
  const is_flash = opts.isAdmin ? flag(prev('is_flash', 0), 0) : ex ? Number(ex.is_flash) : 0;
  const is_top = opts.isAdmin ? flag(prev('is_top', 0), 0) : ex ? Number(ex.is_top) : 0;
  const is_new = opts.isAdmin ? flag(prev('is_new', 1), 1) : ex ? Number(ex.is_new) : 1;

  return {
    data: {
      title,
      description,
      category_id,
      price,
      compare_at_price: compareFinal,
      was_price_confirmed: confirmed,
      stock,
      sizes,
      colors,
      images,
      is_sample,
      is_flash,
      is_top,
      is_new,
    },
  };
}
