import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { SEED_BANNERS, SEED_CATEGORIES, SEED_PICKUP_POINTS, SEED_PRODUCTS, SEED_VOUCHERS } from './seed-data';
import { slugify } from './format';
import type { Product, Review } from './types';

const globalForDb = globalThis as unknown as { __omniDb?: Database.Database };

export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

function initDb(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const dbPath = process.env.DATABASE_PATH || path.join(DATA_DIR, 'omniseller.db');
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','vendor','admin')),
      vendor_status TEXT,
      picture TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      icon TEXT NOT NULL DEFAULT 'ShoppingBag',
      sort INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      price INTEGER NOT NULL CHECK(price >= 0),
      compare_at_price INTEGER,
      was_price_confirmed INTEGER NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      sizes TEXT NOT NULL DEFAULT '[]',
      colors TEXT NOT NULL DEFAULT '[]',
      images TEXT NOT NULL DEFAULT '[]',
      vendor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_sample INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('approved','pending','rejected')),
      reject_reason TEXT,
      is_flash INTEGER NOT NULL DEFAULT 0,
      is_top INTEGER NOT NULL DEFAULT 0,
      is_new INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      order_item_id INTEGER UNIQUE REFERENCES order_items(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      body TEXT NOT NULL,
      photos TEXT NOT NULL DEFAULT '[]',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS wishlist (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS pickup_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      weekday_label TEXT NOT NULL DEFAULT 'Monday to Friday',
      weekday_open TEXT NOT NULL DEFAULT '10:00',
      weekday_close TEXT NOT NULL DEFAULT '18:00',
      saturday_label TEXT NOT NULL DEFAULT 'Saturday',
      saturday_open TEXT NOT NULL DEFAULT '10:00',
      saturday_close TEXT NOT NULL DEFAULT '16:00',
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS vouchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      description TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL CHECK(type IN ('percent','fixed')),
      value INTEGER NOT NULL CHECK(value >= 0),
      min_spend INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER,
      active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      usage_limit INTEGER,
      used INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eyebrow TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT 'Shop now',
      cta_link TEXT NOT NULL DEFAULT '/search',
      theme TEXT NOT NULL DEFAULT 'default',
      tone TEXT NOT NULL DEFAULT 'orange',
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      pickup_point_id INTEGER REFERENCES pickup_points(id) ON DELETE SET NULL,
      pickup_name TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      pickup_hours TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      discount INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      voucher_code TEXT,
      status TEXT NOT NULL DEFAULT 'Placed' CHECK(status IN ('Placed','Confirmed','Ready for pickup','Collected','Cancelled','Refunded')),
      order_code TEXT NOT NULL,
      fulfilment TEXT NOT NULL DEFAULT 'pickup',
      delivery_location TEXT,
      delivery_address TEXT,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_ref TEXT,
      stock_restored INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      vendor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      price INTEGER NOT NULL,
      qty INTEGER NOT NULL CHECK(qty > 0),
      size TEXT,
      color TEXT,
      image TEXT,
      reviewed INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_emails (
      email TEXT PRIMARY KEY COLLATE NOCASE,
      added_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS delivery_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0 CHECK(amount >= 0),
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS item_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      budget INTEGER,
      notify_email INTEGER NOT NULL DEFAULT 1,
      notify_browser INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','available','closed')),
      admin_note TEXT,
      notified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
    CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
  `);

  // Vendor accounts need admin approval before they can list goods.
  // Older databases get the column here; vendors that already existed are treated as approved.
  const userCols = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!userCols.some((c) => c.name === 'vendor_status')) {
    db.exec('ALTER TABLE users ADD COLUMN vendor_status TEXT');
  }
  db.prepare("UPDATE users SET vendor_status = 'approved' WHERE role = 'vendor' AND vendor_status IS NULL").run();

  // Vendor application details (two-phase onboarding) live on the same account.
  const VENDOR_COLUMNS: [string, string][] = [
    ['store_name', 'TEXT'], ['vendor_full_name', 'TEXT'], ['vendor_phone', 'TEXT'], ['nin', 'TEXT'],
    ['nin_status', "TEXT NOT NULL DEFAULT 'none'"], ['id_document', 'TEXT'], ['bank_name', 'TEXT'],
    ['bank_account_name', 'TEXT'], ['bank_account_no', 'TEXT'], ['vendor_selfie', 'TEXT'], ['vendor_address', 'TEXT'],
    ['vendor_city', 'TEXT'], ['vendor_type', "TEXT NOT NULL DEFAULT 'individual'"], ['vendor_cac', 'TEXT'],
    ['vendor_fee_paid', 'INTEGER NOT NULL DEFAULT 0'], ['vendor_applied_at', 'TEXT'], ['vendor_note', 'TEXT'],
  ];
  for (const [name, def] of VENDOR_COLUMNS) {
    if (!userCols.some((c) => c.name === name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${def}`);
  }

  // Delivery details and charges live on the order.
  const orderCols = db.prepare('PRAGMA table_info(orders)').all() as { name: string }[];
  const ORDER_COLUMNS: [string, string][] = [
    ['fulfilment', "TEXT NOT NULL DEFAULT 'pickup'"], ['delivery_location', 'TEXT'],
    ['delivery_address', 'TEXT'], ['delivery_fee', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [name, def] of ORDER_COLUMNS) {
    if (!orderCols.some((c) => c.name === name)) db.exec(`ALTER TABLE orders ADD COLUMN ${name} ${def}`);
  }

  // Copy and pickup address updates for older databases.
  db.prepare('UPDATE pickup_points SET address = ? WHERE address IN (?, ?, ?)').run('FreshX Services Laundry Shop, Ground floor, Block A, Mandela Hostel, UNIPORT', 'FreshX Laundry Shop, Block A, Mandela Hostel', 'Ground floor, Block A, Mandela Hostel, UNIPORT', 'FreshX Services Laundry Shop, Ground floor, Block A, Mandela Hostel, UNIPORT');
  db.prepare("UPDATE banners SET cta_label = 'Shop now' WHERE cta_label = 'Start shopping'").run();
  db.prepare("UPDATE banners SET subtitle = REPLACE(subtitle, 'Port Harcourt City', 'Portharcourt City') WHERE subtitle LIKE '%Port Harcourt City%'").run();
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('social_links', ?)").run(
    JSON.stringify({ whatsapp: 'https://whatsapp.com/channel/0029VbABEn6FcovzR9HeDg06', instagram: '', tiktok: '', facebook: '', x: '' }),
  );

  ensureAdmin(db);
  seedIfNeeded(db);
  migrateCatalogue(db);
  migratePickupChoba(db);
  seedDeliveryLocations(db);
  return db;
}

export const BUILT_IN_ADMIN_EMAILS = ['omniseller.admin@gmail.com', 'osimvictorific@gmail.com'];

export function adminEmails(db?: Database.Database): string[] {
  const list: string[] = [];
  const add = (raw: string) => {
    const email = raw.trim().toLowerCase();
    if (email && !list.includes(email)) list.push(email);
  };
  add(process.env.ADMIN_EMAIL || '');
  for (const raw of (process.env.ADMIN_EMAILS || '').split(',')) add(raw);
  for (const email of BUILT_IN_ADMIN_EMAILS) add(email);
  try {
    const d = db || getDb();
    const rows = d.prepare('SELECT email FROM admin_emails').all() as { email: string }[];
    for (const row of rows) add(row.email);
  } catch {
    /* the table may not exist yet during first setup */
  }
  return list;
}

// Where an admin email comes from: the built-in list, the environment, or the Admins tab.
export type AdminEmailSource = 'built-in' | 'environment' | 'added';

export function envAdminEmails(): string[] {
  const list: string[] = [];
  const add = (raw: string) => {
    const email = raw.trim().toLowerCase();
    if (email && !list.includes(email)) list.push(email);
  };
  add(process.env.ADMIN_EMAIL || '');
  for (const raw of (process.env.ADMIN_EMAILS || '').split(',')) add(raw);
  for (const email of BUILT_IN_ADMIN_EMAILS) add(email);
  return list;
}

export function adminEmailSource(email: string, db?: Database.Database): AdminEmailSource {
  const lower = email.trim().toLowerCase();
  if (envAdminEmails().includes(lower)) return 'environment';
  if (BUILT_IN_ADMIN_EMAILS.includes(lower)) return 'built-in';
  const d = db || getDb();
  const row = d.prepare('SELECT 1 FROM admin_emails WHERE lower(email) = ?').get(lower);
  return row ? 'added' : 'built-in';
}

export type AdminEmailRow = { email: string; source: AdminEmailSource; added_by?: string | null; created_at?: string };

// Every admin email with where it comes from, for the Admins tab.
export function listAdminEmails(): AdminEmailRow[] {
  const db = getDb();
  const rows = db.prepare('SELECT email, added_by, created_at FROM admin_emails ORDER BY created_at, email').all() as {
    email: string; added_by: string | null; created_at: string;
  }[];
  const list: AdminEmailRow[] = [];
  const seen = new Set<string>();
  for (const email of adminEmails(db)) {
    const lower = email.trim().toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    const row = rows.find((r) => r.email.toLowerCase() === lower);
    list.push({ email: lower, source: adminEmailSource(lower, db), added_by: row?.added_by ?? null, created_at: row?.created_at });
  }
  return list;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && adminEmails().includes(email.trim().toLowerCase());
}

// Environment variable names that set the password of a built-in admin email.
export const ADMIN_EMAIL_PASSWORD_VARS: Record<string, string> = {
  'omniseller.admin@gmail.com': 'OMNISELLER_ADMIN_PASSWORD',
  'osimvictorific@gmail.com': 'OSIM_ADMIN_PASSWORD',
};

// Permanent built-in password for the main admin account. It is set on every start.
// An environment variable (OMNISELLER_ADMIN_PASSWORD) can still override it.
export const BUILT_IN_ADMIN_PASSWORDS: Record<string, string> = {
  'omniseller.admin@gmail.com': '123456789aa',
};

function adminPasswordFromEnv(email: string, envAdminEmail: string): string {
  const named = ADMIN_EMAIL_PASSWORD_VARS[email];
  let password = named ? (process.env[named] || '').trim() : '';
  if (!password && email === envAdminEmail) password = (process.env.ADMIN_PASSWORD || '').trim();
  if (!password) password = BUILT_IN_ADMIN_PASSWORDS[email] || '';
  return password;
}

function ensureAdmin(db: Database.Database) {
  // Accounts with a reserved admin email always get admin access.
  const promote = db.prepare("UPDATE users SET role = 'admin', active = 1 WHERE lower(email) = ? AND role <> 'admin'");
  const allAdminEmails = adminEmails(db);
  for (const email of allAdminEmails) promote.run(email);

  const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@omniseller.ng').trim().toLowerCase();

  // Set the password from the environment for each admin email that has one.
  for (const email of allAdminEmails) {
    const password = adminPasswordFromEnv(email, envAdminEmail);
    if (!password) continue;
    if (password.length < 8) {
      console.warn(`[admin] Password for ${email} is too short. Use at least 8 characters.`);
      continue;
    }
    const existing = db.prepare('SELECT id, password_hash FROM users WHERE lower(email) = ?').get(email) as
      | { id: number; password_hash: string | null }
      | undefined;
    if (existing) {
      const same = !!existing.password_hash && bcrypt.compareSync(password, existing.password_hash);
      if (!same) {
        db.prepare("UPDATE users SET password_hash = ?, role = 'admin', active = 1 WHERE id = ?").run(bcrypt.hashSync(password, 10), existing.id);
      }
    } else {
      db.prepare("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin')").run('Omniseller Admin', email, null, bcrypt.hashSync(password, 10));
    }
  }

  const existing = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (existing) return;
  const email = envAdminEmail;
  let password = process.env.ADMIN_PASSWORD || '';
  let generated = false;
  if (!password || password.length < 8) {
    password = crypto.randomBytes(9).toString('base64url');
    generated = true;
  }
  const hash = bcrypt.hashSync(password, 10);
  db.prepare("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin')").run('Omniseller Admin', email, null, hash);
  if (generated) {
    fs.writeFileSync(path.join(DATA_DIR, 'admin-login.txt'), `email: ${email}\npassword: ${password}\nChange this after first login.\n`, { mode: 0o600 });
  }
}

function uniqueSlug(db: Database.Database, base: string): string {
  let slug = slugify(base);
  let n = 2;
  while (db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) {
    slug = `${slugify(base)}-${n++}`;
  }
  return slug;
}

// CHOBA pickup now runs from Bahamas Estate, Choba: Friday 9AM-4PM, Saturday 10AM-3PM.
function migratePickupChoba(db: Database.Database) {
  const done = db.prepare("SELECT value FROM settings WHERE key = 'pickup_choba_v2'").get();
  if (done) return;
  db.prepare(
    "UPDATE pickup_points SET address = ?, weekday_label = 'Friday', weekday_open = '09:00', weekday_close = '16:00', saturday_label = 'Saturday', saturday_open = '10:00', saturday_close = '15:00' WHERE name LIKE 'CHOBA%' OR address LIKE '%Bahamas%'",
  ).run('Bahamas Estate, Choba');
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('pickup_choba_v2', '1')").run();
}

// Delivery areas in Port Harcourt with their charges. Admin can change them at any time.
function seedDeliveryLocations(db: Database.Database) {
  const done = db.prepare("SELECT value FROM settings WHERE key = 'delivery_seeded_v1'").get();
  if (done) return;
  const count = db.prepare('SELECT COUNT(*) AS n FROM delivery_locations').get() as { n: number };
  if (count.n === 0) {
    const insert = db.prepare('INSERT INTO delivery_locations (name, amount, active, sort) VALUES (?, ?, 1, ?)');
    const rows: [string, number, number][] = [
      ['Choba / UNIPORT area', 500, 1],
      ['Rumuokoro / Ozuoba', 1000, 2],
      ['Rumuola / NTA / Woji', 1200, 3],
      ['GRA / Trans-Amadi / Port Harcourt city centre', 1500, 4],
    ];
    for (const [name, amount, sort] of rows) insert.run(name, amount, sort);
  }
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('delivery_seeded_v1', '1')").run();
}

function seedIfNeeded(db: Database.Database) {
  const seeded = db.prepare("SELECT value FROM settings WHERE key = 'seeded'").get() as { value: string } | undefined;
  if (seeded) return;

  const tx = db.transaction(() => {
    const catIds = new Map<string, number>();
    const insertCat = db.prepare('INSERT INTO categories (name, slug, icon, sort, active) VALUES (?, ?, ?, ?, 1)');
    for (const c of SEED_CATEGORIES) {
      const info = insertCat.run(c.name, c.slug, c.icon, c.sort);
      catIds.set(c.slug, Number(info.lastInsertRowid));
    }

    const insertProduct = db.prepare(`
      INSERT INTO products (title, slug, description, category_id, price, compare_at_price, was_price_confirmed, stock, sizes, colors, images, is_sample, status, is_flash, is_top, is_new, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, datetime('now', ?), datetime('now', ?))
    `);
    const insertReview = db.prepare(`
      INSERT INTO reviews (product_id, author_name, rating, body, is_demo, created_at)
      VALUES (?, ?, ?, ?, 0, datetime('now', ?))
    `);

    let index = 0;
    for (const p of SEED_PRODUCTS) {
      index++;
      const categoryId = catIds.get(p.category);
      if (!categoryId) throw new Error(`Unknown seed category: ${p.category}`);
      const stock = p.isLive ? p.stock : p.stock > 0 ? p.stock : 10 + ((index * 7) % 15);
      const compare = p.wasPriceConfirmed && p.compareAt && p.compareAt > p.price ? p.compareAt : null;
      const ago = `-${index + 2} days`;
      const info = insertProduct.run(
        p.title,
        uniqueSlug(db, p.title),
        p.description,
        categoryId,
        p.price,
        compare,
        compare ? 1 : 0,
        stock,
        JSON.stringify(p.sizes || []),
        JSON.stringify(p.colors || []),
        JSON.stringify(p.images),
        0,
        p.isFlash ? 1 : 0,
        p.isTop ? 1 : 0,
        p.isNew ? 1 : 0,
        ago,
        ago,
      );
      const productId = Number(info.lastInsertRowid);
      if (p.reviews) {
        for (const r of p.reviews) {
          insertReview.run(productId, r.author, r.rating, r.body, `-${r.daysAgo} days`);
        }
      }
    }

    const insertBanner = db.prepare('INSERT INTO banners (eyebrow, title, subtitle, cta_label, cta_link, theme, tone, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const b of SEED_BANNERS) {
      insertBanner.run(b.eyebrow, b.title, b.subtitle, b.cta_label, b.cta_link, b.theme, b.tone, b.active, b.sort);
    }

    const insertPickup = db.prepare('INSERT INTO pickup_points (name, address, weekday_label, weekday_open, weekday_close, saturday_label, saturday_open, saturday_close, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of SEED_PICKUP_POINTS) {
      insertPickup.run(p.name, p.address, p.weekday_label, p.weekday_open, p.weekday_close, p.saturday_label, p.saturday_open, p.saturday_close, p.active, p.sort);
    }

    const insertVoucher = db.prepare('INSERT INTO vouchers (code, description, type, value, min_spend, max_discount, active, expires_at, usage_limit, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const v of SEED_VOUCHERS) {
      insertVoucher.run(v.code, v.description, v.type, v.value, v.min_spend, v.max_discount, v.active, v.expires_at, v.usage_limit, v.used);
    }

    db.prepare("INSERT INTO settings (key, value) VALUES ('theme', 'christmas')").run();
    db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', '1')").run();
  });
  tx();
}

function migrateCatalogue(db: Database.Database) {
  const done = db.prepare("SELECT value FROM settings WHERE key = 'catalogue_v2'").get();
  if (done) return;
  const tx = db.transaction(() => {
    // Earlier builds seeded every product as a sample. They are now all normal,
    // orderable products with stock, and their reviews belong to the product.
    db.prepare('UPDATE products SET is_sample = 0, stock = 10 + ((id * 7) % 15) WHERE is_sample = 1 AND stock <= 0').run();
    db.prepare('UPDATE products SET is_sample = 0 WHERE is_sample = 1').run();
    db.prepare('UPDATE reviews SET is_demo = 0 WHERE is_demo != 0').run();

    const findProduct = db.prepare('SELECT id FROM products WHERE title = ?');
    const findReview = db.prepare('SELECT id FROM reviews WHERE product_id = ? AND author_name = ?');
    const updateRating = db.prepare('UPDATE reviews SET rating = ? WHERE id = ?');
    const insertReview = db.prepare("INSERT INTO reviews (product_id, author_name, rating, body, is_demo, created_at) VALUES (?, ?, ?, ?, 0, datetime('now', ?))");
    for (const p of SEED_PRODUCTS) {
      if (!p.reviews?.length) continue;
      const row = findProduct.get(p.title) as { id: number } | undefined;
      if (!row) continue;
      for (const r of p.reviews) {
        const existing = findReview.get(row.id, r.author) as { id: number } | undefined;
        if (existing) updateRating.run(r.rating, existing.id);
        else insertReview.run(row.id, r.author, r.rating, r.body, `-${r.daysAgo} days`);
      }
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('catalogue_v2', '1')").run();
  });
  tx();
}

export function getDb(): Database.Database {
  if (!globalForDb.__omniDb) {
    globalForDb.__omniDb = initDb();
  }
  return globalForDb.__omniDb;
}

export const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon,
    u.name AS vendor_name, u.store_name AS store_name,
    COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.product_id = p.id), 0) AS rating,
    (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.vendor_id
`;

export function hydrateProduct(row: Record<string, unknown>): Product & Record<string, unknown> {
  return {
    ...row,
    sizes: JSON.parse((row.sizes as string) || '[]'),
    colors: JSON.parse((row.colors as string) || '[]'),
    images: JSON.parse((row.images as string) || '[]'),
    rating: Number(row.rating || 0),
    review_count: Number(row.review_count || 0),
  } as Product & Record<string, unknown>;
}

export function hydrateReview(row: Record<string, unknown>): Review & Record<string, unknown> {
  return { ...row, photos: JSON.parse((row.photos as string) || '[]') } as Review & Record<string, unknown>;
}

export function getSetting(key: string, fallback = ''): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  getDb().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

export function nowSql(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}
