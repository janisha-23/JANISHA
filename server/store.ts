import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  Category,
  ContactMessage,
  Coupon,
  CustomerProfile,
  Order,
  PaymentVerificationEvent,
  Product,
  ProductImageRecord,
  Review,
  StoreSettings,
} from '../src/types.ts';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
} from './seed.ts';

export interface StoredCustomer extends CustomerProfile {
  passwordHash: string;
}

export interface StoredOrder extends Order {
  paymentProofFilename: string | null;
  paymentProofMime: string | null;
  stockRestored?: boolean;
}

export interface StoredNewsletter {
  email: string;
  createdAt: string;
}

export interface PasswordResetRecord {
  id: string;
  email: string;
  tokenHash: string;
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

export interface StoreDatabase {
  catalogVersion: number;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  productImages: ProductImageRecord[];
  coupons: Coupon[];
  orders: StoredOrder[];
  paymentHistory: PaymentVerificationEvent[];
  reviews: Review[];
  customers: StoredCustomer[];
  newsletter: StoredNewsletter[];
  messages: ContactMessage[];
  passwordResets: PasswordResetRecord[];
  orderSeq: number;
  adminCredentialHash: string | null;
  adminName: string;
  adminEmail: string;
  adminTokenVersion: number;
  adminUpdatedAt: string | null;
  officialQrFilename: string | null;
  officialQrMime: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'janora-store.json');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const PRIVATE_PROOFS_DIR = path.join(DATA_DIR, 'private-proofs');
export const OFFICIAL_QR_DIR = path.join(DATA_DIR, 'qr');

const DEFAULT_QR_TARGET_NAME = 'official-paytm-qr-default.jpeg';
const DEFAULT_QR_SOURCE_PATH = path.resolve(
  process.cwd(),
  'public',
  'assets',
  'aistudio',
  'WhatsApp_Image_2026-12-23_at_12.51.17_PM_7b118d64.jpeg'
);

const CURRENT_CATALOG_VERSION = 3;

export const DEFAULT_ADMIN_NAME = 'JANORA Owner';
export const DEFAULT_ADMIN_EMAIL = 'janora.jeweller2026@gmail.com';

function ensureDirs(): void {
  for (const dir of [DATA_DIR, UPLOAD_DIR, PRIVATE_PROOFS_DIR, OFFICIAL_QR_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function ensureDefaultQrFile(): { filename: string; mime: string } | null {
  ensureDirs();
  const target = path.join(OFFICIAL_QR_DIR, DEFAULT_QR_TARGET_NAME);
  if (fs.existsSync(target)) {
    return { filename: DEFAULT_QR_TARGET_NAME, mime: 'image/jpeg' };
  }
  if (fs.existsSync(DEFAULT_QR_SOURCE_PATH)) {
    // Copy exact original bytes untouched
    fs.copyFileSync(DEFAULT_QR_SOURCE_PATH, target);
    return { filename: DEFAULT_QR_TARGET_NAME, mime: 'image/jpeg' };
  }
  return null;
}

function getConfiguredAdminName(): string {
  return (process.env.ADMIN_NAME || DEFAULT_ADMIN_NAME).trim() || DEFAULT_ADMIN_NAME;
}

function getConfiguredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

export function sanitizeOrder(order: StoredOrder): Order {
  const { paymentProofFilename: _pf, paymentProofMime: _pm, stockRestored: _sr, ...safe } = order;
  return safe;
}

function createInitialStore(): StoreDatabase {
  const defaultQr = ensureDefaultQrFile();
  return {
    catalogVersion: CURRENT_CATALOG_VERSION,
    settings: {
      ...INITIAL_SETTINGS,
      officialQrUploaded: Boolean(defaultQr),
      officialQrUpdatedAt: defaultQr ? new Date().toISOString() : null,
    },
    categories: structuredClone(INITIAL_CATEGORIES),
    products: structuredClone(INITIAL_PRODUCTS),
    productImages: [],
    coupons: structuredClone(INITIAL_COUPONS),
    orders: [],
    paymentHistory: [],
    reviews: structuredClone(INITIAL_REVIEWS),
    customers: [],
    newsletter: [],
    messages: [],
    passwordResets: [],
    orderSeq: 1001,
    adminCredentialHash: null,
    adminName: getConfiguredAdminName(),
    adminEmail: getConfiguredAdminEmail(),
    adminTokenVersion: 1,
    adminUpdatedAt: null,
    officialQrFilename: defaultQr ? defaultQr.filename : null,
    officialQrMime: defaultQr ? defaultQr.mime : null,
  };
}

let cachedDb: StoreDatabase | null = null;

export function getStore(): StoreDatabase {
  if (cachedDb) {
    return cachedDb;
  }
  ensureDirs();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      const fallback = createInitialStore();
      let mutated = false;

      const adminCredentialHash =
        typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : null;

      let adminEmail =
        typeof parsed.adminEmail === 'string' && parsed.adminEmail
          ? parsed.adminEmail.trim().toLowerCase()
          : fallback.adminEmail;
      if (!adminCredentialHash && adminEmail === 'admin@janora.in') {
        adminEmail = getConfiguredAdminEmail();
        mutated = true;
      }

      const adminName =
        typeof parsed.adminName === 'string' && parsed.adminName.trim()
          ? parsed.adminName.trim()
          : getConfiguredAdminName();
      if (!parsed.adminName) {
        mutated = true;
      }

      const needsCatalogMigration = (parsed.catalogVersion || 0) < 2;
      const needsNewEarringsMigration = (parsed.catalogVersion || 0) < 3;

      const categories =
        needsCatalogMigration || !Array.isArray(parsed.categories) || parsed.categories.length === 0
          ? structuredClone(INITIAL_CATEGORIES)
          : parsed.categories;
      const seedById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
      const products =
        needsCatalogMigration || !Array.isArray(parsed.products) || parsed.products.length === 0
          ? structuredClone(INITIAL_PRODUCTS)
          : parsed.products.map((p) => {
              let nextPrice = p.price;
              let nextCompare = p.compareAtPrice;
              const seeded = seedById.get(p.id);
              if (!Number.isFinite(nextPrice) || nextPrice < 350 || nextPrice > 999) {
                nextPrice = seeded
                  ? seeded.price
                  : Math.min(999, Math.max(350, Math.round(Number(nextPrice) || 350)));
              }
              if (nextCompare !== null && nextCompare !== undefined) {
                if (nextCompare > 999 || nextCompare <= nextPrice) {
                  nextCompare =
                    seeded && seeded.compareAtPrice !== null && seeded.compareAtPrice > nextPrice
                      ? seeded.compareAtPrice
                      : nextPrice < 999
                      ? 999
                      : null;
                }
              }
              if (nextPrice !== p.price || nextCompare !== p.compareAtPrice) {
                mutated = true;
                return { ...p, price: nextPrice, compareAtPrice: nextCompare };
              }
              return p;
            });
      if (needsNewEarringsMigration && !needsCatalogMigration) {
        const existingIds = new Set(products.map((p) => p.id));
        const newIds = ['prod-er-07', 'prod-er-08', 'prod-er-09', 'prod-er-10'];
        for (const id of newIds) {
          const item = seedById.get(id);
          if (item && !existingIds.has(id)) {
            products.push(structuredClone(item));
          }
        }
        mutated = true;
      }
      const reviews =
        needsCatalogMigration || !Array.isArray(parsed.reviews)
          ? structuredClone(INITIAL_REVIEWS)
          : parsed.reviews.map((r) => {
              if (r.comment.includes('Cash on Delivery')) {
                mutated = true;
                return {
                  ...r,
                  comment: r.comment.replace('Cash on Delivery', 'UPI QR'),
                };
              }
              return r;
            });
      if (needsCatalogMigration) {
        mutated = true;
      }

      // Keep UPI_QR orders only
      const rawOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
      const orders: StoredOrder[] = rawOrders
        .filter((o) => o && o.paymentMethod === 'UPI_QR')
        .map((o) => {
          const cleaned = { ...o } as StoredOrder & { codFee?: number };
          if ('codFee' in cleaned) {
            delete cleaned.codFee;
            mutated = true;
          }
          return {
            ...cleaned,
            upiTransactionId:
              typeof o.upiTransactionId === 'string' ? o.upiTransactionId : null,
            paymentSubmittedAt:
              typeof o.paymentSubmittedAt === 'string' ? o.paymentSubmittedAt : null,
            paymentProofFilename:
              typeof o.paymentProofFilename === 'string' ? o.paymentProofFilename : null,
            paymentProofMime: typeof o.paymentProofMime === 'string' ? o.paymentProofMime : null,
            hasPaymentScreenshot: Boolean(o.hasPaymentScreenshot && o.paymentProofFilename),
          };
        });
      if (orders.length !== rawOrders.length) {
        mutated = true;
      }

      // Verify official Paytm QR file presence on disk; seed owner's exact uploaded file on v2 upgrade
      let officialQrFilename =
        typeof parsed.officialQrFilename === 'string' && parsed.officialQrFilename
          ? parsed.officialQrFilename
          : null;
      let officialQrMime =
        typeof parsed.officialQrMime === 'string' && parsed.officialQrMime
          ? parsed.officialQrMime
          : null;

      if (officialQrFilename) {
        const base = path.resolve(OFFICIAL_QR_DIR);
        const resolved = path.resolve(base, officialQrFilename);
        if (!resolved.startsWith(base + path.sep) || !fs.existsSync(resolved)) {
          officialQrFilename = null;
          officialQrMime = null;
          mutated = true;
        }
      }

      if (!officialQrFilename && needsCatalogMigration) {
        const defaultQr = ensureDefaultQrFile();
        if (defaultQr) {
          officialQrFilename = defaultQr.filename;
          officialQrMime = defaultQr.mime;
          mutated = true;
        }
      }

      const rawSettings = (parsed.settings || {}) as Partial<StoreSettings> & {
        codEnabled?: unknown;
        codFee?: unknown;
      };
      if ('codEnabled' in rawSettings || 'codFee' in rawSettings) {
        mutated = true;
      }
      const announcementText =
        needsCatalogMigration || typeof rawSettings.announcementText !== 'string'
          ? fallback.settings.announcementText
          : rawSettings.announcementText.includes('Cash on Delivery')
          ? fallback.settings.announcementText
          : rawSettings.announcementText;
      if (announcementText !== rawSettings.announcementText) {
        mutated = true;
      }
      const settings: StoreSettings = {
        announcementEnabled:
          typeof rawSettings.announcementEnabled === 'boolean'
            ? rawSettings.announcementEnabled
            : fallback.settings.announcementEnabled,
        announcementText,
        freeShippingThreshold:
          typeof rawSettings.freeShippingThreshold === 'number'
            ? rawSettings.freeShippingThreshold
            : fallback.settings.freeShippingThreshold,
        flatShippingCharge:
          typeof rawSettings.flatShippingCharge === 'number'
            ? rawSettings.flatShippingCharge
            : fallback.settings.flatShippingCharge,
        supportEmail:
          typeof rawSettings.supportEmail === 'string' && rawSettings.supportEmail !== 'care@janora.in'
            ? rawSettings.supportEmail
            : fallback.settings.supportEmail,
        supportPhone:
          needsCatalogMigration || typeof rawSettings.supportPhone !== 'string'
            ? fallback.settings.supportPhone
            : rawSettings.supportPhone,
        instagramHandle:
          typeof rawSettings.instagramHandle === 'string' &&
          rawSettings.instagramHandle.trim() &&
          rawSettings.instagramHandle !== '@janora.jewels'
            ? rawSettings.instagramHandle
            : fallback.settings.instagramHandle,
        estimatedDispatchNote:
          needsCatalogMigration || typeof rawSettings.estimatedDispatchNote !== 'string'
            ? fallback.settings.estimatedDispatchNote
            : rawSettings.estimatedDispatchNote,
        storeLocation:
          needsCatalogMigration || typeof rawSettings.storeLocation !== 'string'
            ? fallback.settings.storeLocation
            : rawSettings.storeLocation,
        upiPayeeLabel:
          needsCatalogMigration ||
          typeof rawSettings.upiPayeeLabel !== 'string' ||
          !rawSettings.upiPayeeLabel.trim()
            ? fallback.settings.upiPayeeLabel
            : rawSettings.upiPayeeLabel,
        upiInstructions:
          typeof rawSettings.upiInstructions === 'string' && rawSettings.upiInstructions.trim()
            ? rawSettings.upiInstructions
            : fallback.settings.upiInstructions,
        officialQrUploaded: Boolean(officialQrFilename),
        officialQrUpdatedAt: officialQrFilename
          ? typeof rawSettings.officialQrUpdatedAt === 'string' && rawSettings.officialQrUpdatedAt
            ? rawSettings.officialQrUpdatedAt
            : new Date().toISOString()
          : null,
      };
      if (rawSettings.instagramHandle !== settings.instagramHandle) {
        mutated = true;
      }

      const paymentHistory = Array.isArray(parsed.paymentHistory) ? parsed.paymentHistory : [];

      cachedDb = {
        catalogVersion: CURRENT_CATALOG_VERSION,
        settings,
        categories,
        products,
        productImages: Array.isArray(parsed.productImages) ? parsed.productImages : [],
        coupons: needsCatalogMigration
          ? structuredClone(INITIAL_COUPONS)
          : Array.isArray(parsed.coupons)
          ? parsed.coupons
          : fallback.coupons,
        orders,
        paymentHistory,
        reviews,
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
        orderSeq: typeof parsed.orderSeq === 'number' && parsed.orderSeq >= 1001 ? parsed.orderSeq : 1001,
        adminCredentialHash,
        adminName,
        adminEmail,
        adminTokenVersion: typeof parsed.adminTokenVersion === 'number' ? parsed.adminTokenVersion : 1,
        adminUpdatedAt: typeof parsed.adminUpdatedAt === 'string' ? parsed.adminUpdatedAt : null,
        officialQrFilename,
        officialQrMime,
      };
      if (mutated) {
        saveStore(cachedDb);
      }
      return cachedDb;
    } catch {
      // Recover gracefully by creating fresh store if JSON file is corrupted
    }
  }
  cachedDb = createInitialStore();
  saveStore(cachedDb);
  return cachedDb;
}

export function saveStore(db: StoreDatabase): void {
  ensureDirs();
  cachedDb = db;
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function validateAndDecodeImageDataUrl(
  dataUrl: string,
  maxBytes: number
): { buffer: Buffer; mime: 'image/png' | 'image/jpeg' | 'image/webp'; ext: 'png' | 'jpg' | 'webp' } | { error: string } {
  if (typeof dataUrl !== 'string' || !dataUrl) {
    return { error: 'Please select an image file (PNG, JPEG, or WebP).' };
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { error: 'Only PNG, JPEG, or WebP image files are accepted.' };
  }
  const mime = match[1] as 'image/png' | 'image/jpeg' | 'image/webp';
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) {
    return { error: 'Uploaded image file is empty.' };
  }
  if (buffer.length > maxBytes) {
    return { error: `Image must be smaller than ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }

  const isPng = buffer.subarray(0, 4).toString('hex') === '89504e47';
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { error: 'Uploaded file signature does not match a valid PNG, JPEG, or WebP image.' };
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { buffer, mime, ext };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password is too long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidImageUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
