import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import type {
  AdminOverviewStats,
  CategorySlug,
  Coupon,
  OrderItem,
  OrderStatus,
  Product,
  Review,
} from './src/types.ts';
import {
  OFFICIAL_QR_DIR,
  PRIVATE_PROOFS_DIR,
  UPLOAD_DIR,
  getStore,
  hashPassword,
  hashResetToken,
  isValidImageUrl,
  safeEqualStrings,
  sanitizeOrder,
  saveStore,
  slugify,
  validateAndDecodeImageDataUrl,
  validateStrongPassword,
  verifyPassword,
  type StoredOrder,
} from './server/store.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_CATEGORIES: CategorySlug[] = ['necklaces', 'rings', 'bracelets', 'earrings'];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'Payment Verification Pending',
  'COD Order Placed',
  'Payment Confirmed',
  'Payment Rejected',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const MAX_QR_BYTES = 5 * 1024 * 1024;
const MAX_PRODUCT_IMAGE_BYTES = 4 * 1024 * 1024;

// Support base64-encoded images up to 5 MB (~6.8 MB JSON body)
app.use(express.json({ limit: '10mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Signed token helpers (in-memory Bearer tokens on client; no cookie CSRF risk)
interface TokenPayload {
  role: 'admin' | 'customer';
  sub: string;
  email: string;
  ver?: number;
  exp: number;
}

const revokedTokens = new Set<string>();

// Sliding-window rate limiter for sensitive auth endpoints (5 attempts per 15 min)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 5;
const rateBuckets = new Map<string, number[]>();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0]!.trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getRateStatus(key: string): { blocked: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const prev = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length !== (rateBuckets.get(key) || []).length) {
    rateBuckets.set(key, prev);
  }
  if (prev.length >= RATE_MAX_ATTEMPTS) {
    const oldest = prev[0] || now;
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)),
    };
  }
  return { blocked: false, retryAfterSeconds: 0 };
}

function recordRateFailure(key: string): void {
  const now = Date.now();
  const prev = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  prev.push(now);
  rateBuckets.set(key, prev);
}

function clearRateFailures(key: string): void {
  rateBuckets.delete(key);
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlHours = 12): string {
  const full: TokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (!safeEqualStrings(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = verifyToken(token);
  const db = getStore();
  if (
    !payload ||
    payload.role !== 'admin' ||
    payload.ver !== db.adminTokenVersion ||
    payload.email.toLowerCase() !== db.adminEmail.toLowerCase()
  ) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function getCustomerFromReq(req: Request): TokenPayload | null {
  const token = extractBearer(req);
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'customer') return null;
  return payload;
}

function isEnvAdminConfigured(): boolean {
  return Boolean((process.env.ADMIN_PASSCODE || '').trim());
}

// Serve uploaded product photographs safely (public catalog photos only)
app.get('/uploads/:filename', (req, res) => {
  const filename = req.params.filename || '';
  if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const baseDir = path.resolve(UPLOAD_DIR);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(resolved);
});

// Serve the owner's exact uploaded Paytm UPI QR code read-only (byte-for-byte untouched)
app.get('/api/payment/qr', (_req, res) => {
  const db = getStore();
  if (!db.officialQrFilename || !db.officialQrMime) {
    res.status(404).json({ error: 'Official Paytm UPI QR code has not been uploaded yet.' });
    return;
  }
  const baseDir = path.resolve(OFFICIAL_QR_DIR);
  const resolved = path.resolve(baseDir, db.officialQrFilename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Official Paytm UPI QR code file is missing.' });
    return;
  }
  res.setHeader('Content-Type', db.officialQrMime);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(resolved);
});

// Pricing calculation helper (always server-authoritative)
interface CheckoutCartLine {
  productId: string;
  quantity: number;
}

function calculateOrderTotals(
  rawItems: unknown,
  couponCodeRaw: unknown
): {
  error?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  appliedCoupon: Coupon | null;
  shippingCharge: number;
  total: number;
} {
  const db = getStore();
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      error: 'Your shopping cart is empty.',
      items: [],
      subtotal: 0,
      discountAmount: 0,
      appliedCoupon: null,
      shippingCharge: 0,
      total: 0,
    };
  }

  const aggregated = new Map<string, number>();
  for (const entry of rawItems as CheckoutCartLine[]) {
    if (!entry || typeof entry.productId !== 'string') continue;
    const qty = Math.floor(Number(entry.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
      return {
        error: 'Invalid item quantity.',
        items: [],
        subtotal: 0,
        discountAmount: 0,
        appliedCoupon: null,
        shippingCharge: 0,
        total: 0,
      };
    }
    aggregated.set(entry.productId, (aggregated.get(entry.productId) || 0) + qty);
  }

  if (aggregated.size === 0) {
    return {
      error: 'No valid products found in cart.',
      items: [],
      subtotal: 0,
      discountAmount: 0,
      appliedCoupon: null,
      shippingCharge: 0,
      total: 0,
    };
  }

  const items: OrderItem[] = [];
  let subtotal = 0;

  for (const [productId, quantity] of aggregated.entries()) {
    const product = db.products.find((p) => p.id === productId && p.isActive);
    if (!product) {
      return {
        error: 'One or more products in your cart are no longer available.',
        items: [],
        subtotal: 0,
        discountAmount: 0,
        appliedCoupon: null,
        shippingCharge: 0,
        total: 0,
      };
    }
    if (product.stock < quantity) {
      return {
        error: `Only ${product.stock} unit(s) available for ${product.name}.`,
        items: [],
        subtotal: 0,
        discountAmount: 0,
        appliedCoupon: null,
        shippingCharge: 0,
        total: 0,
      };
    }
    subtotal += product.price * quantity;
    items.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      price: product.price,
      quantity,
      category: product.category,
      illustrationKey: product.illustrationKey,
      customImageUrl: product.customImageUrl,
    });
  }

  let appliedCoupon: Coupon | null = null;
  let discountAmount = 0;
  const code = typeof couponCodeRaw === 'string' ? couponCodeRaw.trim().toUpperCase() : '';
  if (code) {
    const found = db.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
    if (found) {
      const notExpired = !found.expiresAt || new Date(found.expiresAt).getTime() >= Date.now() - 86400000;
      if (notExpired && subtotal >= found.minOrderValue) {
        if (found.type === 'percentage') {
          discountAmount = Math.round((subtotal * found.value) / 100);
          if (found.maxDiscount && discountAmount > found.maxDiscount) {
            discountAmount = found.maxDiscount;
          }
        } else {
          discountAmount = Math.min(found.value, subtotal);
        }
        appliedCoupon = found;
      }
    }
  }

  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingCharge =
    afterDiscount >= db.settings.freeShippingThreshold ? 0 : db.settings.flatShippingCharge;
  const total = afterDiscount + shippingCharge;

  return {
    items,
    subtotal,
    discountAmount,
    appliedCoupon,
    shippingCharge,
    total,
  };
}

function getIndianPincodeEstimate(code: string) {
  const prefix2 = code.slice(0, 2);
  const zoneMap: Record<string, { region: string; days: string }> = {
    '11': { region: 'Delhi NCR', days: '2–4 business days' },
    '12': { region: 'Haryana / Gurugram', days: '3–5 business days' },
    '20': { region: 'Noida / Western UP', days: '3–5 business days' },
    '30': { region: 'Jaipur & Rajasthan', days: '3–5 business days' },
    '38': { region: 'Ahmedabad & Gujarat', days: '3–4 business days' },
    '39': { region: 'Surat & South Gujarat', days: '3–4 business days' },
    '40': { region: 'Mumbai & Thane', days: '2–3 business days' },
    '41': { region: 'Pune & Western Maharashtra', days: '2–4 business days' },
    '44': { region: 'Nagpur & Vidarbha', days: '3–5 business days' },
    '50': { region: 'Hyderabad & Telangana', days: '3–4 business days' },
    '56': { region: 'Bengaluru & Karnataka', days: '3–4 business days' },
    '60': { region: 'Chennai & Tamil Nadu', days: '3–5 business days' },
    '64': { region: 'Coimbatore Region', days: '4–6 business days' },
    '68': { region: 'Kochi & Kerala', days: '4–6 business days' },
    '70': { region: 'Kolkata & West Bengal', days: '3–5 business days' },
    '75': { region: 'Bhubaneswar & Odisha', days: '4–6 business days' },
    '78': { region: 'Guwahati & North-East', days: '5–8 business days' },
    '80': { region: 'Patna & Bihar', days: '4–6 business days' },
  };
  return zoneMap[prefix2] || { region: 'All-India Standard Zone', days: '4–7 business days' };
}

function maskUtr(utr: string): string {
  const clean = (utr || '').trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

// ==========================================
// PUBLIC STOREFRONT API
// ==========================================

app.get('/api/bootstrap', (_req, res) => {
  const db = getStore();
  res.json({
    categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    products: db.products.filter((p) => p.isActive),
    reviews: db.reviews.filter((r) => r.isApproved),
    settings: db.settings,
  });
});

app.get('/api/products', (req, res) => {
  const db = getStore();
  let items = db.products.filter((p) => p.isActive);
  const category = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const minPrice = Number(req.query.minPrice || 0);
  const maxPrice = Number(req.query.maxPrice || 100000);
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';

  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (search) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.subcategory.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.category.toLowerCase().includes(search)
    );
  }
  items = items.filter((p) => p.price >= minPrice && p.price <= maxPrice);

  if (sort === 'price-asc') {
    items = [...items].sort((a, b) => a.price - b.price);
  } else if (sort === 'price-desc') {
    items = [...items].sort((a, b) => b.price - a.price);
  } else if (sort === 'newest') {
    items = [...items].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
  } else {
    items = [...items].sort(
      (a, b) => Number(b.isBestseller) * 2 + b.rating - (Number(a.isBestseller) * 2 + a.rating)
    );
  }

  res.json({ products: items });
});

app.get('/api/products/:slug', (req, res) => {
  const db = getStore();
  const product = db.products.find((p) => (p.slug === req.params.slug || p.id === req.params.slug) && p.isActive);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const reviews = db.reviews.filter((r) => r.productId === product.id && r.isApproved);
  const related = db.products
    .filter((p) => p.category === product.category && p.id !== product.id && p.isActive)
    .slice(0, 4);
  res.json({ product, reviews, related });
});

app.get('/api/shipping/pincode/:code', (req, res) => {
  const code = (req.params.code || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(code)) {
    res.status(400).json({
      serviceable: false,
      error: 'Please enter a valid 6-digit Indian pincode.',
    });
    return;
  }
  const db = getStore();
  const estimate = getIndianPincodeEstimate(code);
  res.json({
    serviceable: true,
    pincode: code,
    region: estimate.region,
    estimatedDelivery: estimate.days,
    shippingCharge: db.settings.flatShippingCharge,
    freeShippingThreshold: db.settings.freeShippingThreshold,
  });
});

app.post('/api/coupons/validate', (req, res) => {
  const db = getStore();
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const subtotal = Number(req.body?.subtotal || 0);
  if (!code) {
    res.status(400).json({ valid: false, error: 'Please enter a coupon code.' });
    return;
  }
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
  if (!coupon) {
    res.status(404).json({ valid: false, error: 'Coupon code not found or inactive.' });
    return;
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now() - 86400000) {
    res.status(400).json({ valid: false, error: 'This coupon code has expired.' });
    return;
  }
  if (subtotal < coupon.minOrderValue) {
    res.status(400).json({
      valid: false,
      error: `Minimum order value for ${coupon.code} is ₹${coupon.minOrderValue.toLocaleString('en-IN')}.`,
    });
    return;
  }
  let discountAmount =
    coupon.type === 'percentage' ? Math.round((subtotal * coupon.value) / 100) : Math.min(coupon.value, subtotal);
  if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
    discountAmount = coupon.maxDiscount;
  }
  res.json({
    valid: true,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountAmount,
    },
  });
});

app.post('/api/newsletter', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const db = getStore();
  if (!db.newsletter.some((n) => n.email === email)) {
    db.newsletter.push({ email, createdAt: new Date().toISOString() });
    saveStore(db);
  }
  res.json({ ok: true, message: 'Welcome to JANORA. You are subscribed to private drops and seasonal offers.' });
});

app.post('/api/contact', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'General Inquiry';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
    res.status(400).json({ error: 'Please provide your name, a valid email, and a message.' });
    return;
  }

  const db = getStore();
  db.messages.unshift({
    id: `msg-${crypto.randomBytes(4).toString('hex')}`,
    name: name.slice(0, 120),
    email: email.slice(0, 160),
    phone: phone.slice(0, 24),
    subject: subject.slice(0, 120),
    message: message.slice(0, 2000),
    status: 'New',
    createdAt: new Date().toISOString(),
  });
  saveStore(db);
  res.json({ ok: true, message: 'Thank you for writing to JANORA. Our care team will respond shortly.' });
});

app.post('/api/reviews', (req, res) => {
  const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
  const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
  const rating = Math.round(Number(req.body?.rating || 0));
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

  if (!productId || customerName.length < 2 || rating < 1 || rating > 5 || comment.length < 10) {
    res.status(400).json({ error: 'Please fill in your name, rating (1–5), and review note.' });
    return;
  }

  const db = getStore();
  const product = db.products.find((p) => p.id === productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const review: Review = {
    id: `rev-${crypto.randomBytes(4).toString('hex')}`,
    productId: product.id,
    productName: product.name,
    customerName: customerName.slice(0, 80),
    rating,
    title: (title || 'Customer Review').slice(0, 120),
    comment: comment.slice(0, 1000),
    isApproved: false,
    isFeatured: false,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  saveStore(db);
  res.json({ ok: true, message: 'Thank you! Your review has been submitted for approval.' });
});

// ==========================================
// ORDERING — EXCLUSIVE UPI QR CODE PAYMENT
// ==========================================

function validateShippingAddress(body: Record<string, unknown>) {
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.replace(/\D/g, '') : '';
  const addressLine1 = typeof body.addressLine1 === 'string' ? body.addressLine1.trim() : '';
  const addressLine2 = typeof body.addressLine2 === 'string' ? body.addressLine2.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const state = typeof body.state === 'string' ? body.state.trim() : '';
  const pincode = typeof body.pincode === 'string' ? body.pincode.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

  if (customerName.length < 2) return { error: 'Full name is required.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return { error: 'Valid email address is required.' };
  if (customerPhone.length < 10 || customerPhone.length > 12) return { error: 'Valid 10-digit Indian phone number is required.' };
  if (addressLine1.length < 5) return { error: 'Street address is required.' };
  if (city.length < 2 || state.length < 2) return { error: 'City and state are required.' };
  if (!/^[1-9][0-9]{5}$/.test(pincode)) return { error: 'Valid 6-digit Indian pincode is required.' };

  return {
    data: {
      customerName: customerName.slice(0, 120),
      customerEmail: customerEmail.slice(0, 160),
      customerPhone: customerPhone.slice(-10),
      addressLine1: addressLine1.slice(0, 200),
      addressLine2: addressLine2.slice(0, 200),
      city: city.slice(0, 80),
      state: state.slice(0, 80),
      pincode,
      notes,
    },
  };
}

app.post('/api/orders/upi', (req, res) => {
  const db = getStore();
  if (!db.officialQrFilename) {
    res.status(503).json({
      error:
        'The official JANORA Paytm UPI QR code has not been uploaded by the store owner yet. Please try again shortly.',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const addressCheck = validateShippingAddress(body);
  if (addressCheck.error || !addressCheck.data) {
    res.status(400).json({ error: addressCheck.error || 'Invalid shipping address.' });
    return;
  }

  const upiTransactionId =
    typeof body.upiTransactionId === 'string'
      ? body.upiTransactionId.trim().toUpperCase().replace(/\s+/g, '')
      : '';
  if (!/^[A-Z0-9]{8,35}$/.test(upiTransactionId)) {
    res.status(400).json({
      error: 'Please enter a valid UPI Transaction ID / UTR number (8 to 35 letters or digits).',
    });
    return;
  }

  const duplicateOrder = db.orders.find(
    (o) =>
      o.paymentMethod === 'UPI_QR' &&
      (o.upiTransactionId || '').toUpperCase() === upiTransactionId &&
      o.paymentStatus !== 'Payment Rejected' &&
      o.orderStatus !== 'Cancelled'
  );
  if (duplicateOrder) {
    res.status(409).json({
      error: 'This UPI Transaction ID / UTR number has already been submitted for another order.',
    });
    return;
  }

  const decoded = validateAndDecodeImageDataUrl(
    typeof body.screenshotDataUrl === 'string' ? body.screenshotDataUrl : '',
    MAX_PROOF_BYTES
  );
  if ('error' in decoded) {
    res.status(400).json({ error: `Payment screenshot required: ${decoded.error}` });
    return;
  }

  const calc = calculateOrderTotals(body.items, body.couponCode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }

  // Save payment proof inside private non-public directory
  const baseDir = path.resolve(PRIVATE_PROOFS_DIR);
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const proofFilename = `proof-${crypto.randomUUID()}.${decoded.ext}`;
  const targetPath = path.resolve(baseDir, proofFilename);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    res.status(400).json({ error: 'Invalid proof upload destination.' });
    return;
  }
  fs.writeFileSync(targetPath, decoded.buffer);

  const seq = db.orderSeq++;
  const nowIso = new Date().toISOString();
  const orderNumber = `JNR-${seq}`;
  const trackingNumber = `JNTRACK${84000 + seq}`;

  for (const line of calc.items) {
    const product = db.products.find((p) => p.id === line.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - line.quantity);
      product.updatedAt = nowIso;
    }
  }
  if (calc.appliedCoupon) {
    const c = db.coupons.find((item) => item.id === calc.appliedCoupon!.id);
    if (c) c.usageCount += 1;
  }

  const order: StoredOrder = {
    id: `ord-${crypto.randomBytes(5).toString('hex')}`,
    orderNumber,
    trackingNumber,
    customerName: addressCheck.data.customerName,
    customerEmail: addressCheck.data.customerEmail,
    customerPhone: addressCheck.data.customerPhone,
    addressLine1: addressCheck.data.addressLine1,
    addressLine2: addressCheck.data.addressLine2,
    city: addressCheck.data.city,
    state: addressCheck.data.state,
    pincode: addressCheck.data.pincode,
    items: calc.items,
    subtotal: calc.subtotal,
    discountAmount: calc.discountAmount,
    couponCode: calc.appliedCoupon ? calc.appliedCoupon.code : null,
    shippingCharge: calc.shippingCharge,
    codFee: 0,
    total: calc.total,
    paymentMethod: 'UPI_QR',
    paymentStatus: 'Pending Verification',
    upiTransactionId,
    hasPaymentScreenshot: true,
    paymentSubmittedAt: nowIso,
    paymentVerifiedAt: null,
    paymentVerificationNote: null,
    paymentProofFilename: proofFilename,
    paymentProofMime: decoded.mime,
    stockRestored: false,
    orderStatus: 'Payment Verification Pending',
    notes: addressCheck.data.notes,
    timeline: [
      {
        status: 'Payment Verification Pending',
        note: `UPI QR payment details submitted (UTR ending ${upiTransactionId.slice(-4)}). Awaiting verification by JANORA Owner.`,
        timestamp: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.orders.unshift(order);
  db.paymentHistory.unshift({
    id: `pay-${crypto.randomBytes(4).toString('hex')}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    amount: order.total,
    upiTransactionId,
    decision: 'Submitted',
    note: 'Customer submitted UPI Transaction ID and payment screenshot for manual verification.',
    actedBy: order.customerName,
    timestamp: nowIso,
  });
  saveStore(db);

  res.status(201).json({ order: sanitizeOrder(order) });
});

app.post('/api/orders/cod', (req, res) => {
  const db = getStore();
  if (!db.settings.codEnabled) {
    res.status(403).json({
      error: 'Cash on Delivery is currently unavailable. Please pay using our official Paytm UPI QR code.',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const addressCheck = validateShippingAddress(body);
  if (addressCheck.error || !addressCheck.data) {
    res.status(400).json({ error: addressCheck.error || 'Invalid shipping address.' });
    return;
  }

  const calc = calculateOrderTotals(body.items, body.couponCode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }

  const codFee = Math.max(0, Math.round(db.settings.codFee || 0));
  const finalTotal = calc.total + codFee;

  const seq = db.orderSeq++;
  const nowIso = new Date().toISOString();
  const orderNumber = `JNR-${seq}`;
  const trackingNumber = `JNTRACK${84000 + seq}`;

  for (const line of calc.items) {
    const product = db.products.find((p) => p.id === line.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - line.quantity);
      product.updatedAt = nowIso;
    }
  }
  if (calc.appliedCoupon) {
    const c = db.coupons.find((item) => item.id === calc.appliedCoupon!.id);
    if (c) c.usageCount += 1;
  }

  const order: StoredOrder = {
    id: `ord-${crypto.randomBytes(5).toString('hex')}`,
    orderNumber,
    trackingNumber,
    customerName: addressCheck.data.customerName,
    customerEmail: addressCheck.data.customerEmail,
    customerPhone: addressCheck.data.customerPhone,
    addressLine1: addressCheck.data.addressLine1,
    addressLine2: addressCheck.data.addressLine2,
    city: addressCheck.data.city,
    state: addressCheck.data.state,
    pincode: addressCheck.data.pincode,
    items: calc.items,
    subtotal: calc.subtotal,
    discountAmount: calc.discountAmount,
    couponCode: calc.appliedCoupon ? calc.appliedCoupon.code : null,
    shippingCharge: calc.shippingCharge,
    codFee,
    total: finalTotal,
    paymentMethod: 'COD',
    paymentStatus: 'COD - Due on Delivery',
    upiTransactionId: null,
    hasPaymentScreenshot: false,
    paymentSubmittedAt: null,
    paymentVerifiedAt: null,
    paymentVerificationNote: null,
    paymentProofFilename: null,
    paymentProofMime: null,
    stockRestored: false,
    orderStatus: 'COD Order Placed',
    notes: addressCheck.data.notes,
    timeline: [
      {
        status: 'COD Order Placed',
        note: `Cash on Delivery order received. Please keep ₹${finalTotal.toLocaleString('en-IN')} ready upon delivery.`,
        timestamp: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.orders.unshift(order);
  saveStore(db);

  res.status(201).json({ order: sanitizeOrder(order) });
});

app.get('/api/orders/track', (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().toUpperCase() : '';
  if (!query || query.length < 5) {
    res.status(400).json({ error: 'Enter a valid order number (e.g. JNR-1001) or tracking ID.' });
    return;
  }
  const db = getStore();
  const order = db.orders.find(
    (o) => o.orderNumber.toUpperCase() === query || o.trackingNumber.toUpperCase() === query
  );
  if (!order) {
    res.status(404).json({ error: 'No order found matching that order number or tracking ID.' });
    return;
  }
  // Return safe customer-facing tracking summary (mask street address and UTR)
  res.json({
    order: {
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      customerFirstName: order.customerName.split(' ')[0] || 'Customer',
      city: order.city,
      state: order.state,
      pincode: order.pincode,
      items: order.items,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      upiRefMasked: order.upiTransactionId ? maskUtr(order.upiTransactionId) : '',
      orderStatus: order.orderStatus,
      timeline: order.timeline,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
  });
});

// ==========================================
// CUSTOMER ACCOUNT AUTH
// ==========================================

app.post('/api/account/register', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '').slice(-10) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
    res.status(400).json({ error: 'Enter your name, a valid email, and a password (min. 6 characters).' });
    return;
  }

  const db = getStore();
  if (db.customers.some((c) => c.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const customer = {
    id: `cust-${crypto.randomBytes(5).toString('hex')}`,
    name: name.slice(0, 100),
    email,
    phone,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };
  db.customers.push(customer);
  saveStore(db);

  const token = signToken({ role: 'customer', sub: customer.id, email: customer.email }, 24);
  res.status(201).json({
    token,
    profile: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      createdAt: customer.createdAt,
    },
  });
});

app.post('/api/account/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const db = getStore();
  const customer = db.customers.find((c) => c.email === email);
  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signToken({ role: 'customer', sub: customer.id, email: customer.email }, 24);
  res.json({
    token,
    profile: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      createdAt: customer.createdAt,
    },
  });
});

app.post('/api/account/logout', (req, res) => {
  const token = extractBearer(req);
  if (token) revokedTokens.add(token);
  res.json({ ok: true });
});

app.get('/api/account/me', (req, res) => {
  const payload = getCustomerFromReq(req);
  if (!payload) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const db = getStore();
  const customer = db.customers.find((c) => c.id === payload.sub);
  if (!customer) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    profile: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      createdAt: customer.createdAt,
    },
  });
});

app.get('/api/account/orders', (req, res) => {
  const payload = getCustomerFromReq(req);
  if (!payload) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const db = getStore();
  const orders = db.orders
    .filter((o) => o.customerEmail.toLowerCase() === payload.email.toLowerCase())
    .map(sanitizeOrder);
  res.json({ orders });
});

// ==========================================
// ADMIN AUTHENTICATION (OWNER-ONLY SETUP, RATE LIMITING, RESET & ROTATION)
// ==========================================

app.get('/api/admin/auth/status', (_req, res) => {
  const db = getStore();
  const envConfigured = isEnvAdminConfigured();
  res.json({
    envConfigured,
    setupRequired: !envConfigured && !db.adminCredentialHash,
    adminName: db.adminName,
    adminEmail: db.adminEmail,
    emailProviderConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const db = getStore();
  if (isEnvAdminConfigured() || db.adminCredentialHash) {
    res.status(403).json({ error: 'Admin account is already activated. Please sign in.' });
    return;
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

  if (!email || email !== db.adminEmail.toLowerCase()) {
    res.status(403).json({
      error: `Owner setup is restricted to the configured admin email (${db.adminEmail}).`,
    });
    return;
  }
  const strengthError = validateStrongPassword(password);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Password confirmation does not match.' });
    return;
  }

  db.adminCredentialHash = hashPassword(password);
  db.adminTokenVersion += 1;
  db.adminUpdatedAt = new Date().toISOString();
  saveStore(db);

  const token = signToken(
    { role: 'admin', sub: 'owner', email: db.adminEmail, ver: db.adminTokenVersion },
    12
  );
  res.status(201).json({ token, adminName: db.adminName, adminEmail: db.adminEmail });
});

app.post('/api/admin/auth/login', (req, res) => {
  const db = getStore();
  const ip = getClientIp(req);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rateKey = `admin-login:${ip}:${email || 'unknown'}`;

  const rate = getRateStatus(rateKey);
  if (rate.blocked) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    res.status(429).json({
      error: `Too many failed sign-in attempts. Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) before trying again.`,
    });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Enter both admin email and password.' });
    return;
  }

  if (email !== db.adminEmail.toLowerCase()) {
    recordRateFailure(rateKey);
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }

  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  let ok = false;
  if (envPass) {
    ok = safeEqualStrings(password, envPass);
  } else if (db.adminCredentialHash) {
    ok = verifyPassword(password, db.adminCredentialHash);
  } else {
    res.status(409).json({ error: 'Owner setup required first.' });
    return;
  }

  if (!ok) {
    recordRateFailure(rateKey);
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }

  clearRateFailures(rateKey);
  const token = signToken(
    { role: 'admin', sub: 'owner', email: db.adminEmail, ver: db.adminTokenVersion },
    12
  );
  res.json({ token, adminName: db.adminName, adminEmail: db.adminEmail });
});

app.post('/api/admin/auth/forgot', async (req, res) => {
  const db = getStore();
  const ip = getClientIp(req);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const rateKey = `admin-forgot:${ip}`;

  const rate = getRateStatus(rateKey);
  if (rate.blocked) {
    res.status(429).json({
      error: 'Too many reset requests. Please wait before requesting another code.',
    });
    return;
  }
  recordRateFailure(rateKey);

  const genericReply = {
    ok: true,
    emailSent: false,
    message:
      'If this email matches the authorized admin account, a single-use reset code has been generated (valid for 15 minutes).',
  };

  if (!email || email !== db.adminEmail.toLowerCase()) {
    res.json(genericReply);
    return;
  }

  const now = Date.now();
  db.passwordResets = db.passwordResets
    .filter((r) => r.expiresAt > now && !r.used)
    .map((r) => ({ ...r, used: true }));

  const rawToken = crypto.randomBytes(24).toString('hex');
  db.passwordResets.push({
    id: `rst-${crypto.randomBytes(4).toString('hex')}`,
    email: db.adminEmail,
    tokenHash: hashResetToken(rawToken),
    expiresAt: now + 15 * 60 * 1000,
    used: false,
    createdAt: new Date().toISOString(),
  });
  saveStore(db);

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const emailFrom = (process.env.EMAIL_FROM || 'JANORA Security <noreply@janora.in>').trim();

  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [db.adminEmail],
          subject: 'JANORA Admin Password Reset Code',
          text: `Your single-use JANORA admin password reset code is:\n\n${rawToken}\n\nThis code expires in 15 minutes. If you did not request this reset, you can safely ignore this email.`,
        }),
      });
      if (resp.ok) {
        res.json({
          ok: true,
          emailSent: true,
          message: 'A single-use password reset code has been sent to the authorized admin email.',
        });
        return;
      }
    } catch {
      // Fall through to safe server-log fallback
    }
  }

  // Server-only fallback (never return reset tokens in HTTP responses)
  console.log(`[JANORA Security] One-time admin reset code for ${db.adminEmail} (expires in 15 min): ${rawToken}`);
  res.json({
    ok: true,
    emailSent: false,
    message:
      'Transactional email is not configured yet. A single-use reset code has been written to the server console log (valid for 15 minutes), or set RESEND_API_KEY in Secrets for email delivery.',
  });
});

app.post('/api/admin/auth/reset', (req, res) => {
  const db = getStore();
  const ip = getClientIp(req);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const resetToken = typeof req.body?.resetToken === 'string' ? req.body.resetToken.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

  const rateKey = `admin-reset:${ip}`;
  const rate = getRateStatus(rateKey);
  if (rate.blocked) {
    res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
    return;
  }

  if (isEnvAdminConfigured()) {
    res.status(400).json({
      error: 'ADMIN_PASSCODE is set via environment secrets. Update it in Settings -> Secrets to change the password.',
    });
    return;
  }

  const strengthError = validateStrongPassword(newPassword);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'Password confirmation does not match.' });
    return;
  }

  const targetHash = hashResetToken(resetToken);
  const now = Date.now();
  const record = db.passwordResets.find(
    (r) =>
      !r.used &&
      r.expiresAt > now &&
      r.email.toLowerCase() === email &&
      safeEqualStrings(r.tokenHash, targetHash)
  );

  if (!record || email !== db.adminEmail.toLowerCase()) {
    recordRateFailure(rateKey);
    res.status(400).json({ error: 'Invalid or expired reset code.' });
    return;
  }

  record.used = true;
  db.adminCredentialHash = hashPassword(newPassword);
  db.adminTokenVersion += 1;
  db.adminUpdatedAt = new Date().toISOString();
  saveStore(db);
  clearRateFailures(rateKey);

  res.json({ ok: true, message: 'Admin password has been reset. Please sign in with your new password.' });
});

app.post('/api/admin/auth/change-password', requireAdmin, (req, res) => {
  const db = getStore();
  if (isEnvAdminConfigured()) {
    res.status(400).json({
      error: 'ADMIN_PASSCODE is managed via environment secrets. Update it in Settings -> Secrets.',
    });
    return;
  }
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

  if (!db.adminCredentialHash || !verifyPassword(currentPassword, db.adminCredentialHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  const strengthError = validateStrongPassword(newPassword);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'New password confirmation does not match.' });
    return;
  }

  db.adminCredentialHash = hashPassword(newPassword);
  db.adminTokenVersion += 1;
  db.adminUpdatedAt = new Date().toISOString();
  saveStore(db);

  const freshToken = signToken(
    { role: 'admin', sub: 'owner', email: db.adminEmail, ver: db.adminTokenVersion },
    12
  );
  res.json({ ok: true, token: freshToken, message: 'Password updated and other sessions signed out.' });
});

app.post('/api/admin/auth/logout', (req, res) => {
  const token = extractBearer(req);
  if (token) revokedTokens.add(token);
  res.json({ ok: true });
});

app.post('/api/admin/auth/logout-all', requireAdmin, (_req, res) => {
  const db = getStore();
  db.adminTokenVersion += 1;
  saveStore(db);
  res.json({ ok: true });
});

// ==========================================
// PROTECTED ADMIN ROUTES
// ==========================================

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const db = getStore();
  const validOrders = db.orders.filter(
    (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Payment Rejected'
  );
  const isPaidOrder = (o: StoredOrder) =>
    o.paymentStatus === 'Payment Confirmed' || o.paymentStatus === 'Paid';

  // Count confirmed UPI QR payments and collected/delivered COD payments in total revenue
  const totalRevenue = validOrders
    .filter(isPaidOrder)
    .reduce((sum, o) => sum + o.total, 0);
  const pendingVerificationOrders = db.orders.filter(
    (o) =>
      o.paymentMethod === 'UPI_QR' &&
      o.paymentStatus === 'Pending Verification' &&
      o.orderStatus !== 'Cancelled'
  );
  const pendingVerificationRevenue = pendingVerificationOrders.reduce((sum, o) => sum + o.total, 0);
  const codActiveOrders = db.orders.filter(
    (o) => o.paymentMethod === 'COD' && o.orderStatus !== 'Cancelled'
  );
  const codRevenuePending = codActiveOrders
    .filter((o) => o.paymentStatus === 'COD - Due on Delivery')
    .reduce((sum, o) => sum + o.total, 0);

  const categoryBreakdown = VALID_CATEGORIES.map((cat) => {
    const prods = db.products.filter((p) => p.category === cat);
    const orderRevenue = validOrders
      .filter(isPaidOrder)
      .reduce((sum, ord) => {
        const catSum = ord.items
          .filter((i) => i.category === cat)
          .reduce((s, i) => s + i.price * i.quantity, 0);
        return sum + catSum;
      }, 0);
    return {
      category: cat,
      label: cat.charAt(0).toUpperCase() + cat.slice(1),
      productCount: prods.length,
      stockTotal: prods.reduce((s, p) => s + p.stock, 0),
      orderRevenue,
    };
  });

  const monthMap = new Map<string, { orders: number; revenue: number }>();
  for (const ord of validOrders.filter(isPaidOrder)) {
    const dt = new Date(ord.createdAt);
    const label = dt.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    const prev = monthMap.get(label) || { orders: 0, revenue: 0 };
    monthMap.set(label, { orders: prev.orders + 1, revenue: prev.revenue + ord.total });
  }
  const monthlySales = Array.from(monthMap.entries()).map(([label, val]) => ({
    label,
    orders: val.orders,
    revenue: val.revenue,
  }));

  const pendingOrders = db.orders.filter(
    (o) =>
      o.orderStatus === 'Payment Verification Pending' ||
      o.orderStatus === 'COD Order Placed' ||
      o.orderStatus === 'Payment Confirmed' ||
      o.orderStatus === 'Packed' ||
      o.orderStatus === 'Shipped'
  ).length;
  const completedOrders = db.orders.filter((o) => o.orderStatus === 'Delivered').length;

  const stats: AdminOverviewStats = {
    totalRevenue,
    pendingVerificationRevenue,
    codOrders: codActiveOrders.length,
    codRevenuePending,
    totalOrders: db.orders.length,
    pendingPayments: pendingVerificationOrders.length,
    pendingOrders,
    completedOrders,
    activeProducts: db.products.filter((p) => p.isActive).length,
    lowStockCount: db.products.filter((p) => p.isActive && p.stock <= 10).length,
    customerCount: new Set([
      ...db.customers.map((c) => c.email.toLowerCase()),
      ...db.orders.map((o) => o.customerEmail.toLowerCase()),
    ]).size,
    pendingReviews: db.reviews.filter((r) => !r.isApproved).length,
    unreadMessages: db.messages.filter((m) => m.status === 'New').length,
    categoryBreakdown,
    monthlySales,
  };

  res.json({ stats });
});

// Official Paytm UPI QR Manager (stores exact original untouched bytes)
app.post('/api/admin/qr', requireAdmin, (req, res) => {
  const decoded = validateAndDecodeImageDataUrl(
    typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '',
    MAX_QR_BYTES
  );
  if ('error' in decoded) {
    res.status(400).json({ error: decoded.error });
    return;
  }

  const db = getStore();
  const baseDir = path.resolve(OFFICIAL_QR_DIR);
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });

  const newFilename = `official-paytm-qr-${crypto.randomUUID()}.${decoded.ext}`;
  const targetPath = path.resolve(baseDir, newFilename);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    res.status(400).json({ error: 'Invalid destination path.' });
    return;
  }

  // Write exact original bytes without any alteration/cropping/compression
  fs.writeFileSync(targetPath, decoded.buffer);

  // Remove previous QR file if present
  if (db.officialQrFilename) {
    const oldPath = path.resolve(baseDir, db.officialQrFilename);
    if (oldPath.startsWith(baseDir + path.sep) && fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  const nowIso = new Date().toISOString();
  db.officialQrFilename = newFilename;
  db.officialQrMime = decoded.mime;
  db.settings.officialQrUploaded = true;
  db.settings.officialQrUpdatedAt = nowIso;
  saveStore(db);

  res.status(201).json({
    ok: true,
    officialQrUploaded: true,
    officialQrUpdatedAt: nowIso,
  });
});

app.delete('/api/admin/qr', requireAdmin, (_req, res) => {
  const db = getStore();
  const baseDir = path.resolve(OFFICIAL_QR_DIR);
  if (db.officialQrFilename) {
    const oldPath = path.resolve(baseDir, db.officialQrFilename);
    if (oldPath.startsWith(baseDir + path.sep) && fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
  db.officialQrFilename = null;
  db.officialQrMime = null;
  db.settings.officialQrUploaded = false;
  db.settings.officialQrUpdatedAt = null;
  saveStore(db);
  res.json({ ok: true, officialQrUploaded: false });
});

// Admin Payment Verification Queue, Proof Stream & History
app.get('/api/admin/payments', requireAdmin, (_req, res) => {
  const db = getStore();
  res.json({
    orders: db.orders.map(sanitizeOrder),
    paymentHistory: db.paymentHistory,
    officialQrUploaded: db.settings.officialQrUploaded,
    officialQrUpdatedAt: db.settings.officialQrUpdatedAt,
  });
});

app.get('/api/admin/payments/:orderId/screenshot', requireAdmin, (req, res) => {
  const db = getStore();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  if (!order || !order.paymentProofFilename || !order.paymentProofMime) {
    res.status(404).json({ error: 'Payment screenshot not found for this order.' });
    return;
  }
  const baseDir = path.resolve(PRIVATE_PROOFS_DIR);
  const resolved = path.resolve(baseDir, order.paymentProofFilename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Payment screenshot file is unavailable.' });
    return;
  }
  res.setHeader('Content-Type', order.paymentProofMime);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(resolved);
});

app.post('/api/admin/payments/:orderId/verify', requireAdmin, (req, res) => {
  const db = getStore();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.paymentMethod !== 'UPI_QR') {
    res.status(400).json({ error: 'Only UPI QR orders go through bank screenshot verification.' });
    return;
  }

  const decision = req.body?.decision;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'Decision must be "approve" or "reject".' });
    return;
  }

  const nowIso = new Date().toISOString();

  if (decision === 'approve') {
    if (order.orderStatus === 'Cancelled') {
      res.status(400).json({ error: 'Cannot approve payment on a cancelled order.' });
      return;
    }
    // Re-decrement stock only if previously restored on rejection
    if (order.stockRestored) {
      for (const line of order.items) {
        const product = db.products.find((p) => p.id === line.productId);
        if (product) {
          product.stock = Math.max(0, product.stock - line.quantity);
          product.updatedAt = nowIso;
        }
      }
      order.stockRestored = false;
    }
    order.paymentStatus = 'Payment Confirmed';
    if (
      order.orderStatus === 'Payment Verification Pending' ||
      order.orderStatus === 'Payment Rejected'
    ) {
      order.orderStatus = 'Payment Confirmed';
    }
    const approvedNote = note || 'Payment receipt verified in receiving bank account.';
    order.paymentVerifiedAt = nowIso;
    order.paymentVerificationNote = approvedNote;
    order.updatedAt = nowIso;
    order.timeline.push({
      status: 'Payment Confirmed',
      note: approvedNote,
      timestamp: nowIso,
    });
    db.paymentHistory.unshift({
      id: `pay-${crypto.randomBytes(4).toString('hex')}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      amount: order.total,
      upiTransactionId: order.upiTransactionId || 'N/A',
      decision: 'Approved',
      note: approvedNote,
      actedBy: db.adminName,
      timestamp: nowIso,
    });
  } else {
    const rejectedNote =
      note || 'Payment could not be verified in the receiving bank account.';
    order.paymentStatus = 'Payment Rejected';
    order.orderStatus = 'Payment Rejected';
    order.paymentVerifiedAt = nowIso;
    order.paymentVerificationNote = rejectedNote;
    order.updatedAt = nowIso;
    // Restore reserved inventory once upon rejection
    if (!order.stockRestored) {
      for (const line of order.items) {
        const product = db.products.find((p) => p.id === line.productId);
        if (product) {
          product.stock += line.quantity;
          product.updatedAt = nowIso;
        }
      }
      order.stockRestored = true;
    }
    order.timeline.push({
      status: 'Payment Rejected',
      note: rejectedNote,
      timestamp: nowIso,
    });
    db.paymentHistory.unshift({
      id: `pay-${crypto.randomBytes(4).toString('hex')}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      amount: order.total,
      upiTransactionId: order.upiTransactionId || 'N/A',
      decision: 'Rejected',
      note: rejectedNote,
      actedBy: db.adminName,
      timestamp: nowIso,
    });
  }

  saveStore(db);
  res.json({ order: sanitizeOrder(order) });
});

app.get('/api/admin/products', requireAdmin, (_req, res) => {
  res.json({ products: getStore().products });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const category = b.category as CategorySlug;
  const price = Math.round(Number(b.price));
  const stock = Math.max(0, Math.round(Number(b.stock ?? 0)));

  if (name.length < 2 || !VALID_CATEGORIES.includes(category) || !Number.isFinite(price) || price < 350 || price > 1200) {
    res.status(400).json({ error: 'Valid product name, category, and price strictly between ₹350 and ₹1,200 are required.' });
    return;
  }

  const customImageUrl = typeof b.customImageUrl === 'string' && b.customImageUrl.trim() ? b.customImageUrl.trim() : null;
  if (!isValidImageUrl(customImageUrl)) {
    res.status(400).json({ error: 'Image URL must start with https://, http://, or /uploads/.' });
    return;
  }

  const db = getStore();
  const nowIso = new Date().toISOString();
  const baseSlug = slugify(name) || `piece-${Date.now()}`;
  const slug = db.products.some((p) => p.slug === baseSlug) ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;
  const catPrefix = category.slice(0, 2).toUpperCase();

  const defaultKeyMap: Record<CategorySlug, string> = {
    necklaces: 'nk-classic-pendant',
    rings: 'rg-minimal-band',
    bracelets: 'br-minimal-chain',
    earrings: 'er-classic-hoops',
  };

  const product: Product = {
    id: `prod-${crypto.randomBytes(4).toString('hex')}`,
    sku: typeof b.sku === 'string' && b.sku.trim() ? b.sku.trim().toUpperCase().slice(0, 24) : `JNR-${catPrefix}-${String(db.products.length + 1).padStart(3, '0')}`,
    slug,
    name: name.slice(0, 120),
    category,
    subcategory: typeof b.subcategory === 'string' && b.subcategory.trim() ? b.subcategory.trim().slice(0, 60) : `${category.charAt(0).toUpperCase() + category.slice(1)}`,
    price,
    compareAtPrice: b.compareAtPrice ? Math.round(Number(b.compareAtPrice)) : null,
    shortNote: typeof b.shortNote === 'string' ? b.shortNote.trim().slice(0, 140) : 'Modern everyday anti-tarnish design',
    description: typeof b.description === 'string' ? b.description.trim().slice(0, 1200) : 'Crafted for everyday elegance and lasting shine.',
    finish: typeof b.finish === 'string' ? b.finish.trim().slice(0, 120) : 'Anti-tarnish gold-tone finish',
    dimensions: typeof b.dimensions === 'string' ? b.dimensions.trim().slice(0, 120) : 'Standard everyday fit',
    careNote: typeof b.careNote === 'string' ? b.careNote.trim().slice(0, 240) : 'Store in your JANORA pouch and wipe gently with a dry cloth.',
    stock,
    isBestseller: Boolean(b.isBestseller),
    isNewArrival: Boolean(b.isNewArrival ?? true),
    isTrending: Boolean(b.isTrending),
    isExclusive: Boolean(b.isExclusive),
    isActive: b.isActive !== false,
    illustrationKey: defaultKeyMap[category],
    customImageUrl,
    galleryImageUrls: customImageUrl ? [customImageUrl] : [],
    rating: 4.8,
    reviewCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.products.unshift(product);
  saveStore(db);
  res.status(201).json({ product });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const b = req.body || {};
  if (typeof b.name === 'string' && b.name.trim().length >= 2) product.name = b.name.trim().slice(0, 120);
  if (typeof b.category === 'string' && VALID_CATEGORIES.includes(b.category as CategorySlug)) {
    product.category = b.category as CategorySlug;
  }
  if (typeof b.subcategory === 'string' && b.subcategory.trim()) product.subcategory = b.subcategory.trim().slice(0, 60);
  if (b.price !== undefined) {
    const p = Math.round(Number(b.price));
    if (!Number.isFinite(p) || p < 350 || p > 1200) {
      res.status(400).json({ error: 'Price must be strictly between ₹350 and ₹1,200 (INR).' });
      return;
    }
    product.price = p;
  }
  if (b.compareAtPrice !== undefined) {
    product.compareAtPrice = b.compareAtPrice ? Math.round(Number(b.compareAtPrice)) : null;
  }
  if (b.stock !== undefined) {
    product.stock = Math.max(0, Math.round(Number(b.stock)));
  }
  if (typeof b.sku === 'string' && b.sku.trim()) product.sku = b.sku.trim().toUpperCase().slice(0, 24);
  if (typeof b.shortNote === 'string') product.shortNote = b.shortNote.trim().slice(0, 140);
  if (typeof b.description === 'string') product.description = b.description.trim().slice(0, 1200);
  if (typeof b.finish === 'string') product.finish = b.finish.trim().slice(0, 120);
  if (typeof b.dimensions === 'string') product.dimensions = b.dimensions.trim().slice(0, 120);
  if (typeof b.careNote === 'string') product.careNote = b.careNote.trim().slice(0, 240);
  if (b.isBestseller !== undefined) product.isBestseller = Boolean(b.isBestseller);
  if (b.isNewArrival !== undefined) product.isNewArrival = Boolean(b.isNewArrival);
  if (b.isTrending !== undefined) product.isTrending = Boolean(b.isTrending);
  if (b.isExclusive !== undefined) product.isExclusive = Boolean(b.isExclusive);
  if (b.isActive !== undefined) product.isActive = Boolean(b.isActive);
  if (b.customImageUrl !== undefined) {
    const nextUrl = typeof b.customImageUrl === 'string' && b.customImageUrl.trim() ? b.customImageUrl.trim() : null;
    if (!isValidImageUrl(nextUrl)) {
      res.status(400).json({ error: 'Invalid image URL scheme.' });
      return;
    }
    product.customImageUrl = nextUrl;
  }
  product.updatedAt = new Date().toISOString();
  saveStore(db);
  res.json({ product });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  db.products.splice(idx, 1);
  saveStore(db);
  res.json({ ok: true });
});

app.post('/api/admin/upload', requireAdmin, (req, res) => {
  const decoded = validateAndDecodeImageDataUrl(
    typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '',
    MAX_PRODUCT_IMAGE_BYTES
  );
  if ('error' in decoded) {
    res.status(400).json({ error: decoded.error });
    return;
  }

  const filename = `${crypto.randomUUID()}.${decoded.ext}`;
  const baseDir = path.resolve(UPLOAD_DIR);
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
  const target = path.resolve(baseDir, filename);
  if (!target.startsWith(baseDir + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }
  fs.writeFileSync(target, decoded.buffer);
  const url = `/uploads/${filename}`;
  const db = getStore();
  db.productImages.unshift({
    id: `img-${crypto.randomBytes(4).toString('hex')}`,
    productId: typeof req.body?.productId === 'string' && req.body.productId ? req.body.productId : null,
    url,
    label: typeof req.body?.label === 'string' && req.body.label.trim() ? req.body.label.trim().slice(0, 60) : 'Product Photo',
    isPrimary: Boolean(req.body?.isPrimary),
    uploadedAt: new Date().toISOString(),
  });
  saveStore(db);
  res.status(201).json({ url });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const cat = db.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const b = req.body || {};
  if (typeof b.tagline === 'string') cat.tagline = b.tagline.trim().slice(0, 120);
  if (typeof b.description === 'string') cat.description = b.description.trim().slice(0, 500);
  if (Array.isArray(b.subcategories)) {
    cat.subcategories = b.subcategories
      .filter((s: unknown) => typeof s === 'string' && s.trim().length > 0)
      .map((s: string) => s.trim().slice(0, 60));
  }
  saveStore(db);
  res.json({ category: cat });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  res.json({ orders: getStore().orders.map(sanitizeOrder) });
});

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const db = getStore();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const status = req.body?.orderStatus as OrderStatus;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';
  if (!VALID_ORDER_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  // Prevent fulfilment or payment confirmation bypass for UPI QR orders
  if (
    order.paymentMethod === 'UPI_QR' &&
    (status === 'Packed' || status === 'Shipped' || status === 'Delivered') &&
    order.paymentStatus !== 'Payment Confirmed'
  ) {
    res.status(400).json({
      error: 'Confirm UPI payment in Payment Verification before moving this order to Packed, Shipped, or Delivered.',
    });
    return;
  }
  if (status === 'Payment Confirmed' && order.paymentMethod === 'UPI_QR' && order.paymentStatus !== 'Payment Confirmed') {
    res.status(400).json({
      error: 'Use the Payment Verification tab to approve payment after verifying the receipt.',
    });
    return;
  }
  if (status === 'Payment Rejected' && order.paymentMethod === 'UPI_QR' && order.paymentStatus !== 'Payment Rejected') {
    res.status(400).json({
      error: 'Use the Payment Verification tab to reject payment and restore stock.',
    });
    return;
  }

  order.orderStatus = status;
  if (order.paymentMethod === 'COD' && status === 'Delivered') {
    order.paymentStatus = 'Paid';
  }
  const nowIso = new Date().toISOString();
  order.updatedAt = nowIso;
  order.timeline.push({
    status,
    note: note || `Order status updated to ${status}.`,
    timestamp: nowIso,
  });
  saveStore(db);
  res.json({ order: sanitizeOrder(order) });
});

app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
  res.json({ coupons: getStore().coupons });
});

app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const db = getStore();
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const type = req.body?.type === 'flat' ? 'flat' : 'percentage';
  const value = Math.round(Number(req.body?.value));
  const minOrderValue = Math.max(0, Math.round(Number(req.body?.minOrderValue || 0)));

  if (code.length < 3 || !Number.isFinite(value) || value <= 0) {
    res.status(400).json({ error: 'Valid coupon code and discount value are required.' });
    return;
  }
  if (db.coupons.some((c) => c.code === code)) {
    res.status(409).json({ error: 'A coupon with this code already exists.' });
    return;
  }

  const coupon: Coupon = {
    id: `cpn-${crypto.randomBytes(4).toString('hex')}`,
    code: code.slice(0, 20),
    description: typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 140) : '',
    type,
    value: type === 'percentage' ? Math.min(value, 80) : value,
    minOrderValue,
    maxDiscount: req.body?.maxDiscount ? Math.round(Number(req.body.maxDiscount)) : null,
    isActive: true,
    usageCount: 0,
    expiresAt: typeof req.body?.expiresAt === 'string' && req.body.expiresAt ? req.body.expiresAt : null,
  };
  db.coupons.unshift(coupon);
  saveStore(db);
  res.status(201).json({ coupon });
});

app.put('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const coupon = db.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  if (req.body?.isActive !== undefined) coupon.isActive = Boolean(req.body.isActive);
  if (req.body?.value !== undefined) coupon.value = Math.max(1, Math.round(Number(req.body.value)));
  if (req.body?.minOrderValue !== undefined) coupon.minOrderValue = Math.max(0, Math.round(Number(req.body.minOrderValue)));
  saveStore(db);
  res.json({ coupon });
});

app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const idx = db.coupons.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  db.coupons.splice(idx, 1);
  saveStore(db);
  res.json({ ok: true });
});

app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const db = getStore();
  const map = new Map<
    string,
    { name: string; email: string; phone: string; orderCount: number; totalSpent: number; city: string; lastOrderAt: string | null }
  >();

  for (const c of db.customers) {
    map.set(c.email.toLowerCase(), {
      name: c.name,
      email: c.email,
      phone: c.phone || '—',
      orderCount: 0,
      totalSpent: 0,
      city: '—',
      lastOrderAt: null,
    });
  }
  for (const o of db.orders) {
    const key = o.customerEmail.toLowerCase();
    const existing = map.get(key) || {
      name: o.customerName,
      email: o.customerEmail,
      phone: o.customerPhone,
      orderCount: 0,
      totalSpent: 0,
      city: o.city,
      lastOrderAt: o.createdAt,
    };
    existing.orderCount += 1;
    if (
      (o.paymentStatus === 'Payment Confirmed' || o.paymentStatus === 'Paid') &&
      o.orderStatus !== 'Cancelled'
    ) {
      existing.totalSpent += o.total;
    }
    if (!existing.city || existing.city === '—') existing.city = o.city;
    if (!existing.lastOrderAt || o.createdAt > existing.lastOrderAt) existing.lastOrderAt = o.createdAt;
    map.set(key, existing);
  }
  res.json({
    customers: Array.from(map.values()),
    newsletterCount: db.newsletter.length,
  });
});

app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
  res.json({ reviews: getStore().reviews });
});

app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const review = db.reviews.find((r) => r.id === req.params.id);
  if (!review) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (req.body?.isApproved !== undefined) review.isApproved = Boolean(req.body.isApproved);
  if (req.body?.isFeatured !== undefined) review.isFeatured = Boolean(req.body.isFeatured);
  saveStore(db);
  res.json({ review });
});

app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const idx = db.reviews.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  db.reviews.splice(idx, 1);
  saveStore(db);
  res.json({ ok: true });
});

app.get('/api/admin/messages', requireAdmin, (_req, res) => {
  res.json({ messages: getStore().messages });
});

app.put('/api/admin/messages/:id', requireAdmin, (req, res) => {
  const db = getStore();
  const msg = db.messages.find((m) => m.id === req.params.id);
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  if (req.body?.status === 'New' || req.body?.status === 'Reviewed' || req.body?.status === 'Resolved') {
    msg.status = req.body.status;
  }
  saveStore(db);
  res.json({ message: msg });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  const db = getStore();
  res.json({
    settings: db.settings,
  });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const db = getStore();
  const b = req.body || {};
  if (b.announcementEnabled !== undefined) db.settings.announcementEnabled = Boolean(b.announcementEnabled);
  if (typeof b.announcementText === 'string') db.settings.announcementText = b.announcementText.trim().slice(0, 220);
  if (b.freeShippingThreshold !== undefined) db.settings.freeShippingThreshold = Math.max(0, Math.round(Number(b.freeShippingThreshold)));
  if (b.flatShippingCharge !== undefined) db.settings.flatShippingCharge = Math.max(0, Math.round(Number(b.flatShippingCharge)));
  if (b.codEnabled !== undefined) db.settings.codEnabled = Boolean(b.codEnabled);
  if (b.codFee !== undefined) db.settings.codFee = Math.max(0, Math.round(Number(b.codFee)));
  if (typeof b.supportEmail === 'string') db.settings.supportEmail = b.supportEmail.trim().slice(0, 120);
  if (typeof b.supportPhone === 'string') db.settings.supportPhone = b.supportPhone.trim().slice(0, 32);
  if (typeof b.estimatedDispatchNote === 'string') db.settings.estimatedDispatchNote = b.estimatedDispatchNote.trim().slice(0, 160);
  if (typeof b.upiPayeeLabel === 'string') db.settings.upiPayeeLabel = b.upiPayeeLabel.trim().slice(0, 100);
  if (typeof b.upiInstructions === 'string') db.settings.upiInstructions = b.upiInstructions.trim().slice(0, 500);
  saveStore(db);
  res.json({ settings: db.settings });
});

// ==========================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC
// ==========================================

async function startServer() {
  getStore(); // Ensure store file initialized & migrated

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JANORA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JANORA server:', err);
  process.exit(1);
});
