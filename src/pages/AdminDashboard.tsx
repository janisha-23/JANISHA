import {
  BarChart3,
  Check,
  CheckCircle2,
  Eye,
  FolderOpen,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  QrCode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type {
  AdminOverviewStats,
  Category,
  CategorySlug,
  ContactMessage,
  Coupon,
  Order,
  OrderStatus,
  PaymentVerificationEvent,
  Product,
  Review,
  StoreSettings,
} from '../types';
import { categoryLabel, formatDate, formatDateTime, formatINR } from '../utils/format';
import { JewelleryVisual } from '../components/JewelleryArt';

type AdminTab =
  | 'overview'
  | 'payments'
  | 'products'
  | 'orders'
  | 'coupons'
  | 'reviews'
  | 'customers'
  | 'messages'
  | 'categories'
  | 'settings';

type AuthScreen = 'login' | 'setup' | 'forgot' | 'reset';

interface CustomerRow {
  name: string;
  email: string;
  phone: string;
  orderCount: number;
  totalSpent: number;
  city: string;
  lastOrderAt: string | null;
}

interface AdminDashboardProps {
  adminToken: string | null;
  categories: Category[];
  onTokenChange: (token: string | null) => void;
  onStoreChanged: () => void;
  onExitToStore: () => void;
}

const EMPTY_PRODUCT_FORM = {
  id: '',
  name: '',
  sku: '',
  category: 'necklaces' as CategorySlug,
  subcategory: 'Minimal Necklaces',
  price: 799,
  compareAtPrice: '',
  stock: 15,
  shortNote: '',
  description: '',
  finish: 'Anti-tarnish gold-tone finish',
  dimensions: '',
  careNote: 'Wipe gently with a soft dry cloth after wear and store inside your JANORA pouch.',
  customImageUrl: '',
  isBestseller: false,
  isNewArrival: true,
  isTrending: false,
  isExclusive: false,
  isActive: true,
};

const ORDER_STATUSES: OrderStatus[] = [
  'Payment Verification Pending',
  'COD Order Placed',
  'Payment Confirmed',
  'Payment Rejected',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

function checkPasswordRules(pw: string) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
  };
}

export function AdminDashboard({
  adminToken,
  categories,
  onTokenChange,
  onStoreChanged,
  onExitToStore,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    setupRequired: boolean;
    envConfigured: boolean;
    adminName: string;
    adminEmail: string;
    emailProviderConfigured: boolean;
  }>({
    loading: true,
    setupRequired: false,
    envConfigured: false,
    adminName: 'JANORA Owner',
    adminEmail: 'janora.jeweller2026@gmail.com',
    emailProviderConfigured: false,
  });

  const [authScreen, setAuthScreen] = useState<AuthScreen>('login');
  const [loginEmail, setLoginEmail] = useState('janora.jeweller2026@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string>('');

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentVerificationEvent[]>([]);
  const [officialQrUploaded, setOfficialQrUploaded] = useState(false);
  const [officialQrUpdatedAt, setOfficialQrUpdatedAt] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<'Pending Verification' | 'Payment Confirmed' | 'Payment Rejected' | 'all'>('Pending Verification');
  const [verifyNotes, setVerifyNotes] = useState<Record<string, string>>({});
  const [uploadingQr, setUploadingQr] = useState(false);
  const [removingQr, setRemovingQr] = useState(false);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [proofModal, setProofModal] = useState<{
    order: Order;
    objectUrl: string | null;
    loading: boolean;
    error: string;
  } | null>(null);

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [newsletterCount, setNewsletterCount] = useState(0);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Product editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_PRODUCT_FORM });
  const [productFilter, setProductFilter] = useState<'all' | CategorySlug>('all');
  const [productQuery, setProductQuery] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline quick price & stock drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  // Coupon form state
  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'percentage' | 'flat'>('percentage');
  const [cpnValue, setCpnValue] = useState('10');
  const [cpnMinOrder, setCpnMinOrder] = useState('999');
  const [cpnDesc, setCpnDesc] = useState('');

  // Order note per row
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({});

  // Category edits
  const [catDrafts, setCatDrafts] = useState<Record<string, { tagline: string; description: string; subs: string }>>({});

  // In-dashboard password rotation state
  const [curPw, setCurPw] = useState('');
  const [nextPw, setNextPw] = useState('');
  const [nextPwConfirm, setNextPwConfirm] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((d: { setupRequired?: boolean; envConfigured?: boolean; adminName?: string; adminEmail?: string; emailProviderConfigured?: boolean }) => {
        const setupRequired = Boolean(d.setupRequired);
        setAuthStatus({
          loading: false,
          setupRequired,
          envConfigured: Boolean(d.envConfigured),
          adminName: d.adminName || 'JANORA Owner',
          adminEmail: d.adminEmail || 'janora.jeweller2026@gmail.com',
          emailProviderConfigured: Boolean(d.emailProviderConfigured),
        });
        setAuthScreen(setupRequired ? 'setup' : 'login');
        if (d.adminEmail) setLoginEmail(d.adminEmail);
      })
      .catch(() => setAuthStatus((prev) => ({ ...prev, loading: false })));
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken || ''}`,
    }),
    [adminToken]
  );

  const loadAll = useCallback(async () => {
    if (!adminToken) return;
    const h = { Authorization: `Bearer ${adminToken}` };
    try {
      const resps = await Promise.all([
        fetch('/api/admin/overview', { headers: h }),
        fetch('/api/admin/products', { headers: h }),
        fetch('/api/admin/orders', { headers: h }),
        fetch('/api/admin/payments', { headers: h }),
        fetch('/api/admin/coupons', { headers: h }),
        fetch('/api/admin/reviews', { headers: h }),
        fetch('/api/admin/customers', { headers: h }),
        fetch('/api/admin/messages', { headers: h }),
        fetch('/api/admin/settings', { headers: h }),
      ]);
      if (resps.some((r) => r.status === 401)) {
        onTokenChange(null);
        setAuthError('Your admin session expired. Please sign in again.');
        return;
      }
      const [ov, pr, or, py, cp, rv, cu, ms, st] = await Promise.all(resps.map((r) => r.json()));
      setOverview(ov.stats || null);
      const list = (pr.products || []) as Product[];
      setProducts(list);
      const pDrafts: Record<string, string> = {};
      const sDrafts: Record<string, string> = {};
      for (const p of list) {
        pDrafts[p.id] = String(p.price);
        sDrafts[p.id] = String(p.stock);
      }
      setPriceDrafts(pDrafts);
      setStockDrafts(sDrafts);
      setOrders(or.orders || []);
      setPaymentHistory(py.paymentHistory || []);
      setOfficialQrUploaded(Boolean(py.officialQrUploaded));
      setOfficialQrUpdatedAt(py.officialQrUpdatedAt || null);
      setCoupons(cp.coupons || []);
      setReviews(rv.reviews || []);
      setCustomers(cu.customers || []);
      setNewsletterCount(cu.newsletterCount || 0);
      setMessages(ms.messages || []);
      setSettings(st.settings || null);
    } catch {
      flash('Unable to refresh dashboard data.');
    }
  }, [adminToken, onTokenChange]);

  useEffect(() => {
    if (adminToken) {
      loadAll();
    }
  }, [adminToken, loadAll]);

  useEffect(() => {
    const next: Record<string, { tagline: string; description: string; subs: string }> = {};
    for (const c of categories) {
      next[c.id] = {
        tagline: c.tagline,
        description: c.description,
        subs: c.subcategories.join(', '),
      };
    }
    setCatDrafts(next);
  }, [categories]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthSubmitting(true);
    try {
      if (authScreen === 'setup') {
        const resp = await fetch('/api/admin/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: loginEmail,
            password: loginPassword,
            confirmPassword,
          }),
        });
        const data = (await resp.json()) as { token?: string; error?: string };
        if (!resp.ok || !data.token) {
          setAuthError(data.error || 'Owner activation failed.');
          return;
        }
        onTokenChange(data.token);
        setLoginPassword('');
        setConfirmPassword('');
        setAuthStatus((prev) => ({ ...prev, setupRequired: false }));
        setAuthScreen('login');
      } else if (authScreen === 'login') {
        const resp = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, password: loginPassword }),
        });
        const data = (await resp.json()) as { token?: string; error?: string };
        if (!resp.ok || !data.token) {
          setAuthError(data.error || 'Sign-in failed.');
          return;
        }
        onTokenChange(data.token);
        setLoginPassword('');
      } else if (authScreen === 'forgot') {
        const resp = await fetch('/api/admin/auth/forgot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail }),
        });
        const data = (await resp.json()) as { message?: string; error?: string };
        if (!resp.ok) {
          setAuthError(data.error || 'Could not request reset.');
          return;
        }
        setAuthNotice(data.message || 'If your email matches, a reset code was generated.');
        setAuthScreen('reset');
      } else if (authScreen === 'reset') {
        const resp = await fetch('/api/admin/auth/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: loginEmail,
            resetToken: resetCode,
            newPassword: loginPassword,
            confirmPassword,
          }),
        });
        const data = (await resp.json()) as { message?: string; error?: string };
        if (!resp.ok) {
          setAuthError(data.error || 'Could not reset password.');
          return;
        }
        setAuthNotice(data.message || 'Password updated. Please sign in.');
        setLoginPassword('');
        setConfirmPassword('');
        setResetCode('');
        setAuthScreen('login');
      }
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    onTokenChange(null);
    setAuthScreen('login');
  };

  const handleLogoutAll = async () => {
    if (!adminToken) return;
    await fetch('/api/admin/auth/logout-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    }).catch(() => {});
    onTokenChange(null);
    setAuthNotice('All admin sessions have been signed out.');
    setAuthScreen('login');
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    const resp = await fetch('/api/admin/auth/change-password', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        currentPassword: curPw,
        newPassword: nextPw,
        confirmPassword: nextPwConfirm,
      }),
    });
    const data = (await resp.json()) as { token?: string; message?: string; error?: string };
    if (!resp.ok) {
      setPwMsg({ ok: false, text: data.error || 'Could not update password.' });
      return;
    }
    if (data.token) onTokenChange(data.token);
    setCurPw('');
    setNextPw('');
    setNextPwConfirm('');
    setPwMsg({ ok: true, text: data.message || 'Password updated.' });
  };

  // Unauthenticated secure Admin Login / Setup / Forgot / Reset screens
  if (!adminToken) {
    const pwRules = checkPasswordRules(loginPassword);
    const showRules = authScreen === 'setup' || authScreen === 'reset';

    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-16 bg-[#F9F5EE]">
        <div className="w-full max-w-[460px] bg-[#FFFFFF] border border-[#E6DDD0] p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-10 h-10 bg-[#F6F0E6] text-[#A6823F] mb-1">
              <Lock className="w-4 h-4" />
            </div>
            <span className="font-display text-[28px] tracking-[0.22em] text-[#34291F] block">
              JANORA
            </span>
            <p className="text-[12px] tracking-[0.16em] uppercase text-[#A6823F]">
              {authScreen === 'setup'
                ? 'Private Owner Setup'
                : authScreen === 'forgot'
                ? 'Reset Admin Password'
                : authScreen === 'reset'
                ? 'Enter Reset Code'
                : 'Secure Admin Login'}
            </p>
            <p className="text-[13px] text-[#7A6B5D] leading-relaxed">
              {authScreen === 'setup'
                ? `Activate the authorized owner account (${authStatus.adminEmail}) by creating a strong password. This setup locks permanently once activated.`
                : authScreen === 'forgot'
                ? 'Enter your authorized admin email to generate a single-use password reset code.'
                : authScreen === 'reset'
                ? 'Enter the single-use reset code along with your new password.'
                : 'Authorized store owners only. Sessions are encrypted and rate-limited against repeated attempts.'}
            </p>
          </div>

          {authStatus.loading ? (
            <p className="text-center text-[13px] text-[#7A6B5D] py-4">Checking security status...</p>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Admin Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  readOnly={authScreen === 'setup'}
                  className={`w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B] ${
                    authScreen === 'setup' ? 'bg-[#F9F5EE] text-[#5A4B3E]' : 'bg-[#FFFFFF]'
                  }`}
                />
              </div>

              {authScreen === 'reset' && (
                <div>
                  <label className="block text-[12px] text-[#5A4B3E] mb-1">Single-Use Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Paste code from email or server log"
                    className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[13px] font-mono-tabular focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>
              )}

              {authScreen !== 'forgot' && (
                <div>
                  <label className="block text-[12px] text-[#5A4B3E] mb-1">
                    {authScreen === 'setup' || authScreen === 'reset' ? 'Create Strong Password' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete={authScreen === 'login' ? 'current-password' : 'new-password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                  />
                </div>
              )}

              {showRules && (
                <>
                  <ul className="grid grid-cols-2 gap-1.5 text-[11px] text-[#7A6B5D] bg-[#F9F5EE] p-3 border border-[#EDE3D5]">
                    <li className={pwRules.length ? 'text-[#34291F] font-medium' : ''}>
                      {pwRules.length ? '✓' : '·'} 8+ characters
                    </li>
                    <li className={pwRules.upper ? 'text-[#34291F] font-medium' : ''}>
                      {pwRules.upper ? '✓' : '·'} Uppercase letter
                    </li>
                    <li className={pwRules.lower ? 'text-[#34291F] font-medium' : ''}>
                      {pwRules.lower ? '✓' : '·'} Lowercase letter
                    </li>
                    <li className={pwRules.number ? 'text-[#34291F] font-medium' : ''}>
                      {pwRules.number ? '✓' : '·'} At least 1 number
                    </li>
                  </ul>
                  <div>
                    <label className="block text-[12px] text-[#5A4B3E] mb-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                    />
                  </div>
                </>
              )}

              {authNotice && (
                <p className="text-[12px] text-[#5A4B3E] bg-[#F9F5EE] border border-[#E6DDD0] p-3 leading-relaxed">
                  {authNotice}
                </p>
              )}

              {authError && (
                <p className="text-[12px] text-[#9F3A26] bg-[#FFFFFF] border border-[#E7C2B9] p-3 leading-relaxed">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authSubmitting
                  ? 'Verifying...'
                  : authScreen === 'setup'
                  ? 'Activate Owner Account'
                  : authScreen === 'forgot'
                  ? 'Generate Reset Code'
                  : authScreen === 'reset'
                  ? 'Save New Password'
                  : 'Sign In to Dashboard'}
              </button>

              <div className="flex items-center justify-between text-[12px] pt-1">
                {authScreen === 'login' && !authStatus.envConfigured ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setAuthNotice('');
                      setAuthScreen('forgot');
                    }}
                    className="text-[#A6823F] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                ) : authScreen === 'forgot' || authScreen === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('');
                      setAuthScreen('login');
                    }}
                    className="text-[#A6823F] hover:underline cursor-pointer"
                  >
                    Back to sign in
                  </button>
                ) : (
                  <span className="text-[11px] text-[#7A6B5D]">Owner-only access</span>
                )}

                <button
                  type="button"
                  onClick={onExitToStore}
                  className="text-[#7A6B5D] hover:text-[#34291F] cursor-pointer"
                >
                  Return to store
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Product editor helpers
  const openCreateProduct = () => {
    setForm({ ...EMPTY_PRODUCT_FORM });
    setEditorOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      subcategory: p.subcategory,
      price: p.price,
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      stock: p.stock,
      shortNote: p.shortNote,
      description: p.description,
      finish: p.finish,
      dimensions: p.dimensions,
      careNote: p.careNote,
      customImageUrl: p.customImageUrl || '',
      isBestseller: p.isBestseller,
      isNewArrival: p.isNewArrival,
      isTrending: p.isTrending,
      isExclusive: p.isExclusive,
      isActive: p.isActive,
    });
    setEditorOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      flash('Image must be smaller than 4 MB.');
      return;
    }
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resp = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            dataUrl: String(reader.result || ''),
            productId: form.id || null,
            label: form.name || 'Product Photo',
            isPrimary: true,
          }),
        });
        const data = (await resp.json()) as { url?: string; error?: string };
        if (!resp.ok || !data.url) {
          flash(data.error || 'Upload failed.');
          return;
        }
        setForm((prev) => ({ ...prev, customImageUrl: data.url! }));
        flash('Photograph uploaded.');
      } catch {
        flash('Upload failed.');
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleQuickSavePriceStock = async (p: Product) => {
    const nextPrice = Math.round(Number(priceDrafts[p.id]));
    const nextStock = Math.max(0, Math.round(Number(stockDrafts[p.id])));
    if (!Number.isFinite(nextPrice) || nextPrice < 350 || nextPrice > 1200) {
      flash('Price must be strictly between ₹350 and ₹1,200.');
      return;
    }
    const resp = await fetch(`/api/admin/products/${p.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ price: nextPrice, stock: nextStock }),
    });
    if (resp.ok) {
      await loadAll();
      onStoreChanged();
      flash(`Updated ${p.name} (${formatINR(nextPrice)}, ${nextStock} in stock).`);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(form.id);
    const url = isEdit ? `/api/admin/products/${form.id}` : '/api/admin/products';
    const resp = await fetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        ...form,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        stock: Number(form.stock),
        customImageUrl: form.customImageUrl.trim() || null,
      }),
    });
    const data = (await resp.json()) as { error?: string };
    if (!resp.ok) {
      flash(data.error || 'Could not save product.');
      return;
    }
    setEditorOpen(false);
    await loadAll();
    onStoreChanged();
    flash(isEdit ? 'Product updated.' : 'Product added to catalogue.');
  };

  const handleDeleteProduct = async (id: string) => {
    const resp = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (resp.ok) {
      setDeletingId(null);
      await loadAll();
      onStoreChanged();
      flash('Product deleted.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, orderStatus: OrderStatus) => {
    const note = statusNotes[orderId] || '';
    const resp = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ orderStatus, note }),
    });
    const data = (await resp.json()) as { error?: string };
    if (!resp.ok) {
      flash(data.error || 'Could not update order status.');
      return;
    }
    setStatusNotes((prev) => ({ ...prev, [orderId]: '' }));
    await loadAll();
    flash(`Order updated to ${orderStatus}.`);
  };

  const handleUploadOfficialQr = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      flash('Please select a PNG, JPEG, or WebP image for your Paytm QR code.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      flash('QR code image must be smaller than 5 MB.');
      e.target.value = '';
      return;
    }
    setUploadingQr(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resp = await fetch('/api/admin/qr', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ dataUrl: String(reader.result || '') }),
        });
        const data = (await resp.json()) as { officialQrUpdatedAt?: string; error?: string };
        if (!resp.ok) {
          flash(data.error || 'Could not upload QR code.');
          return;
        }
        setOfficialQrUploaded(true);
        setOfficialQrUpdatedAt(data.officialQrUpdatedAt || new Date().toISOString());
        onStoreChanged();
        flash('Official Paytm UPI QR code saved untouched and live on checkout.');
      } catch {
        flash('QR upload failed. Please try again.');
      } finally {
        setUploadingQr(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveOfficialQr = async () => {
    setRemovingQr(true);
    try {
      const resp = await fetch('/api/admin/qr', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (resp.ok) {
        setOfficialQrUploaded(false);
        setOfficialQrUpdatedAt(null);
        onStoreChanged();
        flash('Official Paytm QR code removed.');
      }
    } finally {
      setRemovingQr(false);
    }
  };

  const openProofModal = async (order: Order) => {
    setProofModal({ order, objectUrl: null, loading: true, error: '' });
    try {
      const resp = await fetch(`/api/admin/payments/${order.id}/screenshot`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!resp.ok) {
        setProofModal({ order, objectUrl: null, loading: false, error: 'Payment proof image could not be loaded.' });
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      setProofModal({ order, objectUrl: url, loading: false, error: '' });
    } catch {
      setProofModal({ order, objectUrl: null, loading: false, error: 'Network error while fetching private proof.' });
    }
  };

  const closeProofModal = () => {
    if (proofModal?.objectUrl) {
      URL.revokeObjectURL(proofModal.objectUrl);
    }
    setProofModal(null);
  };

  const handleVerifyPayment = async (order: Order, decision: 'approve' | 'reject') => {
    setVerifyingOrderId(order.id);
    try {
      const resp = await fetch(`/api/admin/payments/${order.id}/verify`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          decision,
          note: verifyNotes[order.id] || '',
        }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        flash(data.error || 'Payment verification update failed.');
        return;
      }
      setVerifyNotes((prev) => ({ ...prev, [order.id]: '' }));
      if (proofModal?.order.id === order.id) {
        closeProofModal();
      }
      await loadAll();
      onStoreChanged();
      flash(
        decision === 'approve'
          ? `${order.orderNumber} marked as Payment Confirmed.`
          : `${order.orderNumber} marked as Payment Rejected and stock restored.`
      );
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const resp = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        code: cpnCode,
        type: cpnType,
        value: Number(cpnValue),
        minOrderValue: Number(cpnMinOrder),
        description: cpnDesc,
      }),
    });
    const data = (await resp.json()) as { error?: string };
    if (!resp.ok) {
      flash(data.error || 'Could not create coupon.');
      return;
    }
    setCpnCode('');
    setCpnDesc('');
    await loadAll();
    flash('Coupon created.');
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const resp = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(settings),
    });
    if (resp.ok) {
      onStoreChanged();
      flash('Store settings saved.');
    }
  };

  const filteredProducts = products.filter((p) => {
    if (productFilter !== 'all' && p.category !== productFilter) return false;
    if (productQuery.trim()) {
      const q = productQuery.toLowerCase();
      if (!`${p.name} ${p.sku} ${p.subcategory}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'payments', label: 'Payment Verification', icon: QrCode },
    { id: 'products', label: 'Products & Prices', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'coupons', label: 'Coupons & Discounts', icon: Tag },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'messages', label: 'Messages', icon: Mail },
    { id: 'categories', label: 'Categories', icon: FolderOpen },
    { id: 'settings', label: 'Settings & Security', icon: Settings },
  ];

  const paymentFilteredOrders = orders
    .filter((o) => o.paymentMethod === 'UPI_QR')
    .filter((o) => (paymentFilter === 'all' ? true : o.paymentStatus === paymentFilter));

  return (
    <div className="min-h-screen bg-[#F9F5EE] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#34291F] text-[#F5EFE6] flex flex-col">
        <div className="px-6 py-6 border-b border-[#FFFDF8]/12">
          <span className="font-display text-[22px] tracking-[0.2em] text-[#FFFDF8] block">
            JANORA
          </span>
          <span className="text-[11px] tracking-[0.12em] uppercase text-[#E6D1A3] block mt-0.5">
            {authStatus.adminName}
          </span>
          <span className="text-[11px] text-[#C9BDAC] block mt-2 truncate" title={authStatus.adminEmail}>
            {authStatus.adminEmail}
          </span>
        </div>

        <nav className="flex lg:flex-col overflow-x-auto lg:overflow-visible p-3 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#C6A15B]/25 text-[#FFFDF8] font-medium'
                    : 'text-[#DDD3C5] hover:text-[#FFFDF8] hover:bg-[#FFFDF8]/8'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-[#FFFDF8]/12 flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={onExitToStore}
            className="flex-1 px-3 py-2 text-[12px] border border-[#FFFDF8]/25 text-[#F5EFE6] hover:border-[#E6D1A3] transition-colors cursor-pointer"
          >
            View Storefront
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] text-[#E6D1A3] hover:text-[#FFFDF8] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <header className="bg-[#FFFFFF] border-b border-[#E6DDD0] px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
          <div className="text-[13px] text-[#7A6B5D] flex items-center gap-2">
            <span>Admin</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#34291F] font-medium capitalize">{tab}</span>
          </div>
          <div className="flex items-center gap-3">
            {toast && (
              <span className="text-[12px] text-[#A6823F] font-medium animate-fade-in">
                {toast}
              </span>
            )}
            {tab === 'products' && (
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </header>

        <div className="p-6 lg:p-10 max-w-[1320px]">
          {/* OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-8 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {[
                  { label: 'Total Products', value: String(overview.activeProducts), note: `${overview.lowStockCount} low stock (≤10 units)` },
                  { label: 'Total Orders', value: String(overview.totalOrders), note: `${overview.customerCount} unique customers · ${overview.codOrders} COD` },
                  { label: 'Total Sales (Confirmed)', value: formatINR(overview.totalRevenue), note: `UPI Pending ${formatINR(overview.pendingVerificationRevenue)} · COD Due ${formatINR(overview.codRevenuePending)}` },
                  { label: 'Pending UPI Payments', value: String(overview.pendingPayments), note: 'Awaiting manual bank verification' },
                  { label: 'COD Orders Active', value: String(overview.codOrders), note: `Due on delivery ${formatINR(overview.codRevenuePending)}` },
                  { label: 'Completed Orders', value: String(overview.completedOrders), note: `${overview.pendingReviews} pending review(s) · ${overview.unreadMessages} msg(s)` },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6">
                    <p className="text-[12px] text-[#7A6B5D]">{kpi.label}</p>
                    <p className="font-mono-tabular text-[28px] font-medium text-[#34291F] mt-2">
                      {kpi.value}
                    </p>
                    <p className="text-[11px] text-[#7A6B5D] mt-1">{kpi.note}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#A6823F]" />
                    <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                      Category Sales &amp; Stock
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {overview.categoryBreakdown.map((row) => {
                      const maxRev = Math.max(1, ...overview.categoryBreakdown.map((c) => c.orderRevenue));
                      const pct = Math.round((row.orderRevenue / maxRev) * 100);
                      return (
                        <div key={row.category} className="space-y-1.5">
                          <div className="flex justify-between text-[13px]">
                            <span className="text-[#34291F] font-medium">
                              {row.label} · {row.productCount} designs · {row.stockTotal} units
                            </span>
                            <span className="font-mono-tabular text-[#5A4B3E]">
                              {formatINR(row.orderRevenue)}
                            </span>
                          </div>
                          <div className="h-2 bg-[#F6F0E6] w-full overflow-hidden">
                            <div
                              className="h-full bg-[#C6A15B]"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-4">
                  <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                    Monthly Sales Report
                  </h2>
                  <table className="w-full text-[13px]">
                    <thead className="border-b border-[#E6DDD0] text-left text-[#7A6B5D]">
                      <tr>
                        <th className="py-2 font-medium">Month</th>
                        <th className="py-2 font-medium text-right">Orders</th>
                        <th className="py-2 font-medium text-right">Gross Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE3D5]">
                      {overview.monthlySales.map((m) => (
                        <tr key={m.label}>
                          <td className="py-2.5 text-[#34291F]">{m.label}</td>
                          <td className="py-2.5 text-right font-mono-tabular">{m.orders}</td>
                          <td className="py-2.5 text-right font-mono-tabular">{formatINR(m.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            </div>
          )}

          {/* PAYMENT VERIFICATION & OFFICIAL PAYTM QR MANAGER */}
          {tab === 'payments' && (
            <div className="space-y-8 animate-fade-in">
              {/* Official Paytm QR Manager */}
              <section className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE3D5] pb-4">
                  <div>
                    <h2 className="font-display text-[26px] font-medium text-[#34291F]">
                      Official Paytm UPI QR Code
                    </h2>
                    <p className="text-[13px] text-[#7A6B5D] mt-1 max-w-[680px]">
                      Upload your exact original Paytm QR code image. The server stores and displays your file byte-for-byte untouched on the checkout page — never cropped, resized, or altered.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      <span>{uploadingQr ? 'Uploading...' : officialQrUploaded ? 'Replace Official QR' : 'Upload Official QR'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadOfficialQr}
                        className="hidden"
                      />
                    </label>
                    {officialQrUploaded && (
                      <button
                        type="button"
                        disabled={removingQr}
                        onClick={handleRemoveOfficialQr}
                        className="px-3.5 py-2 border border-[#D8CBB8] text-[12px] text-[#9F3A26] hover:border-[#9F3A26] cursor-pointer"
                      >
                        {removingQr ? 'Removing...' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>

                {officialQrUploaded ? (
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-4 shrink-0">
                      <img
                        src={`/api/payment/qr?t=${encodeURIComponent(officialQrUpdatedAt || '1')}`}
                        alt="Uploaded Official Paytm UPI QR Code"
                        className="max-w-[200px] w-full h-auto object-contain"
                      />
                    </div>
                    <div className="space-y-2 text-[13px]">
                      <p className="text-[#34291F] font-medium">
                        Status: Live on Checkout (Original Untouched File)
                      </p>
                      {officialQrUpdatedAt && (
                        <p className="text-[#7A6B5D]">
                          Last updated: {formatDateTime(officialQrUpdatedAt)}
                        </p>
                      )}
                      <p className="text-[#5A4B3E] max-w-[520px] leading-relaxed">
                        JANORA accepts only two payment methods: this untouched Paytm UPI QR Code and Cash on Delivery (COD). Verify every incoming UPI transaction in your receiving bank account before approving an order below.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#F9F5EE] border border-[#E7C2B9] p-5 text-[13px] text-[#5A4B3E]">
                    <p className="font-medium text-[#34291F]">No Paytm UPI QR code uploaded yet</p>
                    <p className="text-[#7A6B5D] mt-1">
                      Checkout currently shows an honest notice waiting for your official QR image. Upload PNG, JPEG, or WebP (max 5 MB) above to enable customer checkout.
                    </p>
                  </div>
                )}
              </section>

              {/* Verification Queue */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="font-display text-[26px] font-medium text-[#34291F]">
                    Payment Verification Queue
                  </h2>
                  <div className="flex items-center gap-1 p-1 bg-[#EDE3D5]/70 overflow-x-auto">
                    {([
                      { id: 'Pending Verification', label: 'Pending' },
                      { id: 'Payment Confirmed', label: 'Confirmed' },
                      { id: 'Payment Rejected', label: 'Rejected' },
                      { id: 'all', label: 'All' },
                    ] as const).map((flt) => (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setPaymentFilter(flt.id)}
                        className={`px-3 py-1.5 text-[12px] whitespace-nowrap transition-colors cursor-pointer ${
                          paymentFilter === flt.id ? 'bg-[#FFFFFF] text-[#34291F] font-medium' : 'text-[#5A4B3E]'
                        }`}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentFilteredOrders.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-10 text-center text-[14px] text-[#7A6B5D]">
                    No orders in this verification view.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {paymentFilteredOrders.map((ord) => (
                      <div key={ord.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE3D5] pb-4">
                          <div className="space-y-1">
                            <p className="font-mono-tabular text-[15px] font-medium text-[#34291F]">
                              {ord.orderNumber} · {ord.customerName}
                            </p>
                            <p className="text-[12px] text-[#5A4B3E]">
                              UTR / Transaction ID:{' '}
                              <strong className="font-mono-tabular text-[#34291F]">{ord.upiTransactionId}</strong>
                            </p>
                            <p className="text-[12px] text-[#7A6B5D]">
                              Submitted: {formatDateTime(ord.paymentSubmittedAt || ord.createdAt)} · +91 {ord.customerPhone}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="font-mono-tabular text-[20px] font-semibold text-[#34291F]">
                              {formatINR(ord.total)}
                            </p>
                            <p
                              className={`text-[12px] font-medium ${
                                ord.paymentStatus === 'Payment Confirmed'
                                  ? 'text-[#34291F]'
                                  : ord.paymentStatus === 'Payment Rejected'
                                  ? 'text-[#9F3A26]'
                                  : 'text-[#A6823F]'
                              }`}
                            >
                              {ord.paymentStatus}
                            </p>
                          </div>
                        </div>

                        {ord.paymentVerificationNote && (
                          <p className="text-[12px] text-[#5A4B3E] bg-[#F9F5EE] px-3 py-2 border border-[#EDE3D5]">
                            Verification Note: {ord.paymentVerificationNote}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3">
                          {ord.hasPaymentScreenshot && (
                            <button
                              type="button"
                              onClick={() => openProofModal(ord)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#34291F] text-[#34291F] text-[12px] font-medium hover:bg-[#F6F0E6] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Payment Screenshot</span>
                            </button>
                          )}

                          <input
                            type="text"
                            value={verifyNotes[ord.id] || ''}
                            onChange={(e) => setVerifyNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                            placeholder="Optional bank check / rejection note..."
                            className="flex-1 min-w-[200px] border border-[#D8CBB8] px-3 py-2 text-[12px]"
                          />

                          <button
                            type="button"
                            disabled={verifyingOrderId === ord.id || ord.paymentStatus === 'Payment Confirmed'}
                            onClick={() => handleVerifyPayment(ord, 'approve')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] disabled:opacity-45 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Payment</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingOrderId === ord.id || ord.paymentStatus === 'Payment Rejected'}
                            onClick={() => handleVerifyPayment(ord, 'reject')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#C97865] text-[#9F3A26] text-[12px] font-medium hover:bg-[#9F3A26] hover:text-white disabled:opacity-45 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject Payment</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Payment Verification History */}
              <section className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-4">
                <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                  Payment Verification History
                </h2>
                {paymentHistory.length === 0 ? (
                  <p className="text-[13px] text-[#7A6B5D]">
                    No payment verification events recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px] min-w-[720px]">
                      <thead className="border-b border-[#E6DDD0] bg-[#FAF6F0] text-left text-[#7A6B5D]">
                        <tr>
                          <th className="py-2.5 px-3 font-medium">Order</th>
                          <th className="py-2.5 px-3 font-medium">Customer</th>
                          <th className="py-2.5 px-3 font-medium">UTR</th>
                          <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                          <th className="py-2.5 px-3 font-medium">Action</th>
                          <th className="py-2.5 px-3 font-medium">By / Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE3D5]">
                        {paymentHistory.map((ev) => (
                          <tr key={ev.id}>
                            <td className="py-2.5 px-3 font-mono-tabular font-medium text-[#34291F]">{ev.orderNumber}</td>
                            <td className="py-2.5 px-3 text-[#5A4B3E]">{ev.customerName}</td>
                            <td className="py-2.5 px-3 font-mono-tabular text-[#5A4B3E]">{ev.upiTransactionId}</td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">{formatINR(ev.amount)}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={
                                  ev.decision === 'Approved'
                                    ? 'text-[#34291F] font-medium'
                                    : ev.decision === 'Rejected'
                                    ? 'text-[#9F3A26] font-medium'
                                    : 'text-[#A6823F]'
                                }
                              >
                                {ev.decision}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[12px] text-[#7A6B5D]">
                              {ev.actedBy} · {formatDateTime(ev.timestamp)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PRODUCTS, PRICES & STOCK */}
          {tab === 'products' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search product name or SKU..."
                  className="bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] min-w-[240px] focus:outline-none focus:border-[#C6A15B]"
                />
                <div className="flex items-center gap-1 p-1 bg-[#EDE3D5]/70">
                  {(['all', 'necklaces', 'rings', 'bracelets', 'earrings'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductFilter(cat)}
                      className={`px-3 py-1.5 text-[12px] capitalize transition-colors cursor-pointer ${
                        productFilter === cat ? 'bg-[#FFFFFF] text-[#34291F] font-medium' : 'text-[#5A4B3E]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#E6DDD0] overflow-x-auto">
                <table className="w-full text-[13px] min-w-[880px]">
                  <thead className="border-b border-[#E6DDD0] bg-[#FAF6F0] text-[#7A6B5D] text-left">
                    <tr>
                      <th className="py-3 px-4 font-medium">Product &amp; Image</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Price (₹)</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium">Photo Source</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE3D5]">
                    {filteredProducts.map((p) => {
                      const dirty =
                        priceDrafts[p.id] !== String(p.price) || stockDrafts[p.id] !== String(p.stock);
                      return (
                        <tr key={p.id} className="hover:bg-[#FAF6F0]/60">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 shrink-0 border border-[#E6DDD0] overflow-hidden">
                                <JewelleryVisual
                                  illustrationKey={p.illustrationKey}
                                  customImageUrl={p.customImageUrl}
                                  alt={p.name}
                                  className="w-full h-full"
                                />
                              </div>
                              <div>
                                <p className="font-medium text-[#34291F]">{p.name}</p>
                                <p className="text-[11px] font-mono-tabular text-[#7A6B5D]">{p.sku}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#5A4B3E]">
                            {categoryLabel(p.category)}
                            <span className="block text-[11px] text-[#7A6B5D]">{p.subcategory}</span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <input
                              type="number"
                              min={350}
                              max={1200}
                              value={priceDrafts[p.id] ?? String(p.price)}
                              onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                              aria-label={`Price for ${p.name}`}
                              className="w-24 text-right border border-[#D8CBB8] px-2 py-1 text-[13px] font-mono-tabular bg-[#FFFFFF]"
                            />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <input
                              type="number"
                              min={0}
                              value={stockDrafts[p.id] ?? String(p.stock)}
                              onChange={(e) => setStockDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                              aria-label={`Stock for ${p.name}`}
                              className={`w-16 text-right border px-2 py-1 text-[13px] font-mono-tabular bg-[#FFFFFF] ${
                                Number(stockDrafts[p.id] ?? p.stock) <= 10
                                  ? 'border-[#C97865] text-[#9F3A26]'
                                  : 'border-[#D8CBB8] text-[#34291F]'
                              }`}
                            />
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[#5A4B3E]">
                            {p.customImageUrl ? 'Uploaded photo' : 'Sample preview'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {dirty && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickSavePriceStock(p)}
                                  className="px-2.5 py-1 bg-[#34291F] text-[#FFFDF8] text-[11px] hover:bg-[#C6A15B] cursor-pointer"
                                >
                                  Save
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                aria-label={`Edit ${p.name}`}
                                className="p-1.5 text-[#5A4B3E] hover:text-[#34291F] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {deletingId === p.id ? (
                                <span className="inline-flex items-center gap-1 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p.id)}
                                    className="px-2 py-1 bg-[#9F3A26] text-white cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingId(null)}
                                    className="px-2 py-1 border border-[#D8CBB8] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeletingId(p.id)}
                                  aria-label={`Delete ${p.name}`}
                                  className="p-1.5 text-[#7A6B5D] hover:text-[#9F3A26] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-4 animate-fade-in">
              {orders.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-10 text-center text-[14px] text-[#7A6B5D]">
                  No orders recorded yet.
                </div>
              ) : (
                orders.map((ord) => (
                  <div key={ord.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE3D5] pb-4">
                      <div>
                        <p className="font-mono-tabular text-[15px] font-medium text-[#34291F]">
                          {ord.orderNumber} · {ord.trackingNumber}
                        </p>
                        <p className="text-[13px] text-[#5A4B3E] mt-0.5">
                          {ord.customerName} · {ord.customerEmail} · +91 {ord.customerPhone}
                        </p>
                        <p className="text-[12px] text-[#7A6B5D] mt-0.5">
                          {ord.addressLine1}, {ord.city}, {ord.state} – {ord.pincode}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="font-mono-tabular text-[18px] font-semibold text-[#34291F]">
                          {formatINR(ord.total)}
                        </p>
                        <p className="text-[12px] text-[#7A6B5D]">
                          {ord.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'UPI QR'} · {ord.paymentStatus}
                        </p>
                        {ord.paymentMethod === 'UPI_QR' && ord.upiTransactionId && (
                          <p className="text-[11px] font-mono-tabular text-[#7A6B5D]">
                            UTR: {ord.upiTransactionId}
                          </p>
                        )}
                        <p className="text-[11px] text-[#7A6B5D]">{formatDate(ord.createdAt)}</p>
                      </div>
                    </div>

                    <div className="text-[13px] space-y-1">
                      {ord.items.map((it) => (
                        <div key={`${ord.id}-${it.sku}`} className="flex justify-between">
                          <span className="text-[#34291F]">{it.name} × {it.quantity}</span>
                          <span className="font-mono-tabular text-[#5A4B3E]">{formatINR(it.price * it.quantity)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-[#EDE3D5] flex flex-wrap items-center gap-3">
                      <select
                        value={ord.orderStatus}
                        onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                        className="border border-[#D8CBB8] px-3 py-1.5 text-[12px] bg-[#FFFFFF]"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={statusNotes[ord.id] || ''}
                        onChange={(e) => setStatusNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                        placeholder="Optional status update note..."
                        className="flex-1 min-w-[200px] border border-[#D8CBB8] px-3 py-1.5 text-[12px]"
                      />
                      {ord.paymentMethod === 'UPI_QR' && (
                        <button
                          type="button"
                          onClick={() => setTab('payments')}
                          className="text-[12px] text-[#A6823F] border-b border-[#C6A15B] pb-0.5 cursor-pointer"
                        >
                          Review Payment
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
              <form onSubmit={handleCreateCoupon} className="lg:col-span-4 bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-4 h-fit">
                <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                  Create Coupon
                </h2>
                <input
                  type="text"
                  required
                  value={cpnCode}
                  onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. FESTIVE15)"
                  className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] uppercase"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select value={cpnType} onChange={(e) => setCpnType(e.target.value as 'percentage' | 'flat')} className="border border-[#D8CBB8] px-3 py-2 text-[13px]">
                    <option value="percentage">Percentage %</option>
                    <option value="flat">Flat ₹</option>
                  </select>
                  <input type="number" required min={1} value={cpnValue} onChange={(e) => setCpnValue(e.target.value)} placeholder="Value" className="border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums" />
                </div>
                <input type="number" min={0} value={cpnMinOrder} onChange={(e) => setCpnMinOrder(e.target.value)} placeholder="Min order value (₹)" className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums" />
                <input type="text" value={cpnDesc} onChange={(e) => setCpnDesc(e.target.value)} placeholder="Short description" className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
                <button type="submit" className="w-full py-2.5 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] cursor-pointer">
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E6DDD0] overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="border-b border-[#E6DDD0] bg-[#FAF6F0] text-left text-[#7A6B5D]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Code</th>
                      <th className="py-3 px-4 font-medium">Offer</th>
                      <th className="py-3 px-4 font-medium text-right">Uses</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE3D5]">
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono-tabular font-medium text-[#34291F]">{c.code}</td>
                        <td className="py-3 px-4 text-[#5A4B3E]">
                          {c.type === 'percentage' ? `${c.value}% off` : `${formatINR(c.value)} off`} · min {formatINR(c.minOrderValue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">{c.usageCount}</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/coupons/${c.id}`, {
                                method: 'PUT',
                                headers: authHeaders(),
                                body: JSON.stringify({ isActive: !c.isActive }),
                              });
                              loadAll();
                            }}
                            className="text-[12px] underline text-[#34291F] cursor-pointer"
                          >
                            {c.isActive ? 'Active' : 'Paused'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/coupons/${c.id}`, {
                                method: 'DELETE',
                                headers: { Authorization: `Bearer ${adminToken}` },
                              });
                              loadAll();
                            }}
                            className="text-[#7A6B5D] hover:text-[#9F3A26] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="space-y-4 animate-fade-in">
              {reviews.map((r) => (
                <div key={r.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[14px] font-medium text-[#34291F]">
                      {r.title} · <span className="tabular-nums text-[#A6823F]">{r.rating}/5</span>
                    </p>
                    <p className="text-[13px] text-[#5A4B3E]">{r.comment}</p>
                    <p className="text-[12px] text-[#7A6B5D]">
                      {r.customerName} · {r.productName} · {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/reviews/${r.id}`, {
                          method: 'PUT',
                          headers: authHeaders(),
                          body: JSON.stringify({ isApproved: !r.isApproved }),
                        });
                        loadAll();
                        onStoreChanged();
                      }}
                      className={`px-3 py-1.5 text-[12px] border cursor-pointer ${
                        r.isApproved ? 'border-[#C6A15B] text-[#34291F]' : 'border-[#D8CBB8] text-[#7A6B5D]'
                      }`}
                    >
                      {r.isApproved ? 'Approved' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/reviews/${r.id}`, {
                          method: 'DELETE',
                          headers: { Authorization: `Bearer ${adminToken}` },
                        });
                        loadAll();
                        onStoreChanged();
                      }}
                      className="p-1.5 text-[#7A6B5D] hover:text-[#9F3A26] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-4 animate-fade-in">
              <p className="text-[13px] text-[#5A4B3E]">
                Newsletter subscribers: <strong className="tabular-nums">{newsletterCount}</strong>
              </p>
              <div className="bg-[#FFFFFF] border border-[#E6DDD0] overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="border-b border-[#E6DDD0] bg-[#FAF6F0] text-left text-[#7A6B5D]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Customer</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-4 font-medium">City</th>
                      <th className="py-3 px-4 font-medium text-right">Orders</th>
                      <th className="py-3 px-4 font-medium text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE3D5]">
                    {customers.map((c) => (
                      <tr key={c.email}>
                        <td className="py-3 px-4 font-medium text-[#34291F]">{c.name}</td>
                        <td className="py-3 px-4 text-[#5A4B3E]">{c.email}</td>
                        <td className="py-3 px-4 text-[#5A4B3E]">{c.city}</td>
                        <td className="py-3 px-4 text-right font-mono-tabular">{c.orderCount}</td>
                        <td className="py-3 px-4 text-right font-mono-tabular">{formatINR(c.totalSpent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MESSAGES */}
          {tab === 'messages' && (
            <div className="space-y-4 animate-fade-in">
              {messages.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-10 text-center text-[14px] text-[#7A6B5D]">
                  No contact inquiries received yet.
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-5 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-medium text-[#34291F]">{m.subject} — {m.name}</p>
                      <select
                        value={m.status}
                        onChange={async (e) => {
                          await fetch(`/api/admin/messages/${m.id}`, {
                            method: 'PUT',
                            headers: authHeaders(),
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          loadAll();
                        }}
                        className="border border-[#D8CBB8] px-2 py-1 text-[12px]"
                      >
                        <option>New</option>
                        <option>Reviewed</option>
                        <option>Resolved</option>
                      </select>
                    </div>
                    <p className="text-[13px] text-[#5A4B3E]">{m.message}</p>
                    <p className="text-[12px] text-[#7A6B5D]">{m.email} {m.phone ? `· ${m.phone}` : ''} · {formatDate(m.createdAt)}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
              {categories.map((cat) => {
                const draft = catDrafts[cat.id];
                if (!draft) return null;
                return (
                  <div key={cat.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-3">
                    <h3 className="font-display text-[24px] font-medium text-[#34291F]">{cat.name}</h3>
                    <input
                      type="text"
                      value={draft.tagline}
                      onChange={(e) => setCatDrafts((prev) => ({ ...prev, [cat.id]: { ...draft, tagline: e.target.value } }))}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                    />
                    <textarea
                      rows={2}
                      value={draft.description}
                      onChange={(e) => setCatDrafts((prev) => ({ ...prev, [cat.id]: { ...draft, description: e.target.value } }))}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                    />
                    <input
                      type="text"
                      value={draft.subs}
                      onChange={(e) => setCatDrafts((prev) => ({ ...prev, [cat.id]: { ...draft, subs: e.target.value } }))}
                      placeholder="Comma-separated subcategories"
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/categories/${cat.id}`, {
                          method: 'PUT',
                          headers: authHeaders(),
                          body: JSON.stringify({
                            tagline: draft.tagline,
                            description: draft.description,
                            subcategories: draft.subs.split(',').map((s) => s.trim()).filter(Boolean),
                          }),
                        });
                        onStoreChanged();
                        flash(`${cat.name} updated.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#34291F] text-[#FFFDF8] text-[12px] hover:bg-[#C6A15B] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Category</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* SETTINGS & SECURITY */}
          {tab === 'settings' && settings && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
              <form onSubmit={handleSaveSettings} className="lg:col-span-7 bg-[#FFFFFF] border border-[#E6DDD0] p-7 space-y-5">
                <h2 className="font-display text-[26px] font-medium text-[#34291F]">
                  Website Settings
                </h2>

                <div className="p-4 bg-[#F9F5EE] border border-[#E6DDD0] text-[13px] space-y-2">
                  <p className="font-medium text-[#34291F]">
                    Payment Methods: Official Paytm UPI QR Code &amp; Cash on Delivery (COD)
                  </p>
                  <p className="text-[#7A6B5D]">
                    {officialQrUploaded
                      ? 'Your official Paytm UPI QR code is live on checkout (JANISHA KAUR ANAND · 9873740730@ptsbi).'
                      : 'Upload your official Paytm UPI QR code in the Payment Verification tab.'}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2 text-[#34291F]">
                      <input
                        type="checkbox"
                        checked={settings.codEnabled}
                        onChange={(e) => setSettings({ ...settings, codEnabled: e.target.checked })}
                        className="accent-[#C6A15B]"
                      />
                      <span>Enable Cash on Delivery (COD)</span>
                    </label>
                    <label className="flex items-center gap-2 text-[#5A4B3E]">
                      <span>COD Fee (₹)</span>
                      <input
                        type="number"
                        min={0}
                        value={settings.codFee}
                        onChange={(e) => setSettings({ ...settings, codFee: Math.max(0, Number(e.target.value)) })}
                        className="w-20 border border-[#D8CBB8] px-2 py-1 text-[13px] tabular-nums bg-[#FFFFFF]"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] text-[#5A4B3E] mb-1">UPI Payee Label</label>
                  <input
                    type="text"
                    value={settings.upiPayeeLabel}
                    onChange={(e) => setSettings({ ...settings, upiPayeeLabel: e.target.value })}
                    className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] text-[#5A4B3E] mb-1">Checkout UPI Instructions</label>
                  <textarea
                    rows={3}
                    value={settings.upiInstructions}
                    onChange={(e) => setSettings({ ...settings, upiInstructions: e.target.value })}
                    className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                  />
                </div>

                <label className="flex items-center gap-2 text-[13px] text-[#34291F]">
                  <input
                    type="checkbox"
                    checked={settings.announcementEnabled}
                    onChange={(e) => setSettings({ ...settings, announcementEnabled: e.target.checked })}
                    className="accent-[#C6A15B]"
                  />
                  <span>Show top announcement bar</span>
                </label>

                <div>
                  <label className="block text-[12px] text-[#5A4B3E] mb-1">Announcement Text</label>
                  <input
                    type="text"
                    value={settings.announcementText}
                    onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
                    className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] text-[#5A4B3E] mb-1">Free Shipping (₹)</label>
                    <input
                      type="number"
                      value={settings.freeShippingThreshold}
                      onChange={(e) => setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#5A4B3E] mb-1">Shipping Charge (₹)</label>
                    <input
                      type="number"
                      value={settings.flatShippingCharge}
                      onChange={(e) => setSettings({ ...settings, flatShippingCharge: Number(e.target.value) })}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] text-[#5A4B3E] mb-1">Support Email</label>
                    <input
                      type="email"
                      value={settings.supportEmail}
                      onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#5A4B3E] mb-1">Support Phone</label>
                    <input
                      type="text"
                      value={settings.supportPhone}
                      onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                      className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
                >
                  Save Store Settings
                </button>
              </form>

              <div className="lg:col-span-5 space-y-6">
                <form onSubmit={handleChangePassword} className="bg-[#FFFFFF] border border-[#E6DDD0] p-7 space-y-4">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#A6823F]" />
                    <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                      Admin Security
                    </h2>
                  </div>
                  <p className="text-[12px] text-[#7A6B5D]">
                    Authorized email: <strong className="text-[#34291F]">{authStatus.adminEmail}</strong>
                  </p>

                  {authStatus.envConfigured ? (
                    <p className="text-[13px] text-[#5A4B3E] bg-[#F9F5EE] p-4 border border-[#E6DDD0]">
                      Your admin password is managed by the <code>ADMIN_PASSCODE</code> environment variable. Update it in Settings → Secrets.
                    </p>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[12px] text-[#5A4B3E] mb-1">Current Password</label>
                        <input
                          type="password"
                          required
                          value={curPw}
                          onChange={(e) => setCurPw(e.target.value)}
                          className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-[#5A4B3E] mb-1">New Password</label>
                        <input
                          type="password"
                          required
                          value={nextPw}
                          onChange={(e) => setNextPw(e.target.value)}
                          className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-[#5A4B3E] mb-1">Confirm New Password</label>
                        <input
                          type="password"
                          required
                          value={nextPwConfirm}
                          onChange={(e) => setNextPwConfirm(e.target.value)}
                          className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]"
                        />
                      </div>
                      {pwMsg && (
                        <p className={`text-[12px] ${pwMsg.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                          {pwMsg.text}
                        </p>
                      )}
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] cursor-pointer"
                      >
                        Update Password
                      </button>
                    </>
                  )}

                  <div className="pt-4 border-t border-[#EDE3D5] space-y-2">
                    <p className="text-[11px] text-[#7A6B5D] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#A6823F]" />
                      <span>
                        Reset emails: {authStatus.emailProviderConfigured ? 'Resend active' : 'Server console fallback (set RESEND_API_KEY)'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={handleLogoutAll}
                      className="w-full py-2 border border-[#D8CBB8] text-[12px] text-[#34291F] hover:border-[#9F3A26] hover:text-[#9F3A26] cursor-pointer"
                    >
                      Sign Out All Sessions
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Product Add/Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-[#241B13]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#E6DDD0] p-7 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#EDE3D5] pb-4">
              <h2 className="font-display text-[28px] font-medium text-[#34291F]">
                {form.id ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 text-[#7A6B5D] hover:text-[#34291F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Product Name</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">SKU</label>
                <input type="text" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} placeholder="Auto-generated if blank" className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] font-mono-tabular" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as CategorySlug })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]">
                  <option value="necklaces">Necklaces</option>
                  <option value="rings">Rings</option>
                  <option value="bracelets">Bracelets</option>
                  <option value="earrings">Earrings</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Subcategory</label>
                <input type="text" value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Selling Price (₹350–₹1,200)</label>
                <input type="number" required min={350} max={1200} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Compare-at Price (Optional ₹)</label>
                <input type="number" min={0} value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Inventory Stock</label>
                <input type="number" required min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px] tabular-nums" />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Dimensions</label>
                <input type="text" value={form.dimensions} onChange={(e) => setForm({ ...form, dimensions: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">
                Product Photograph (PNG, JPEG, WebP · max 4 MB)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#34291F] text-[12px] cursor-pointer hover:bg-[#F6F0E6]">
                  <ImagePlus className="w-4 h-4" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} className="hidden" />
                </label>
                <input
                  type="text"
                  value={form.customImageUrl}
                  onChange={(e) => setForm({ ...form, customImageUrl: e.target.value })}
                  placeholder="Or paste https:// image URL"
                  className="flex-1 min-w-[200px] border border-[#D8CBB8] px-3 py-2 text-[12px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Short Note</label>
              <input type="text" value={form.shortNote} onChange={(e) => setForm({ ...form, shortNote: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Description</label>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border border-[#D8CBB8] px-3 py-2 text-[13px]" />
            </div>

            <div className="flex flex-wrap gap-4 text-[12px] text-[#34291F]">
              {[
                { key: 'isBestseller' as const, label: 'Bestseller' },
                { key: 'isNewArrival' as const, label: 'New Arrival' },
                { key: 'isTrending' as const, label: 'Trending' },
                { key: 'isExclusive' as const, label: 'Exclusive Edit' },
                { key: 'isActive' as const, label: 'Visible in Store' },
              ].map((flag) => (
                <label key={flag.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form[flag.key]}
                    onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                    className="accent-[#C6A15B]"
                  />
                  <span>{flag.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#EDE3D5]">
              <button type="button" onClick={() => setEditorOpen(false)} className="px-5 py-2.5 border border-[#D8CBB8] text-[13px] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] cursor-pointer">
                {form.id ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Private Payment Screenshot Proof Modal */}
      {proofModal && (
        <div
          className="fixed inset-0 z-50 bg-[#241B13]/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[640px] max-h-[92vh] overflow-y-auto bg-[#FFFFFF] border border-[#E6DDD0] p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDE3D5] pb-4">
              <div>
                <p className="text-[11px] tracking-[0.14em] uppercase text-[#A6823F]">
                  Private Payment Proof
                </p>
                <h2 className="font-display text-[26px] font-medium text-[#34291F]">
                  {proofModal.order.orderNumber} · {formatINR(proofModal.order.total)}
                </h2>
                <p className="text-[12px] text-[#5A4B3E] mt-0.5">
                  {proofModal.order.customerName} · UTR:{' '}
                  <strong className="font-mono-tabular">{proofModal.order.upiTransactionId}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={closeProofModal}
                aria-label="Close proof modal"
                className="p-1 text-[#7A6B5D] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F9F5EE] border border-[#EDE3D5] p-4 min-h-[240px] flex items-center justify-center">
              {proofModal.loading ? (
                <p className="text-[13px] text-[#7A6B5D]">Loading private screenshot...</p>
              ) : proofModal.error ? (
                <p className="text-[13px] text-[#9F3A26]">{proofModal.error}</p>
              ) : proofModal.objectUrl ? (
                <img
                  src={proofModal.objectUrl}
                  alt={`Payment proof for ${proofModal.order.orderNumber}`}
                  className="max-h-[480px] w-auto object-contain mx-auto"
                />
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#EDE3D5]">
              <button
                type="button"
                onClick={closeProofModal}
                className="px-4 py-2 border border-[#D8CBB8] text-[12px] text-[#34291F] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={verifyingOrderId === proofModal.order.id || proofModal.order.paymentStatus === 'Payment Rejected'}
                onClick={() => handleVerifyPayment(proofModal.order, 'reject')}
                className="px-4 py-2 border border-[#C97865] text-[#9F3A26] text-[12px] font-medium hover:bg-[#9F3A26] hover:text-white disabled:opacity-45 cursor-pointer"
              >
                Reject Payment
              </button>
              <button
                type="button"
                disabled={verifyingOrderId === proofModal.order.id || proofModal.order.paymentStatus === 'Payment Confirmed'}
                onClick={() => handleVerifyPayment(proofModal.order, 'approve')}
                className="px-5 py-2 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium hover:bg-[#C6A15B] disabled:opacity-45 cursor-pointer"
              >
                Approve Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
