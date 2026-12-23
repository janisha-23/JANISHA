import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BootstrapPayload,
  CartItem,
  Category,
  CustomerProfile,
  Order,
  Product,
  Review,
  StoreSettings,
} from './types';
import { Header, type RoutePath } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { AboutPage, ContactPage, PolicyPage } from './pages/InfoPages';
import { CartPage, CheckoutPage, WishlistPage } from './pages/CartAndCheckout';
import { AccountPage, TrackingPage } from './pages/AccountAndTracking';
import { AdminDashboard } from './pages/AdminDashboard';
import { ReviewsPage } from './pages/ReviewsPage';

const CART_STORAGE_KEY = 'janora_cart_v1';
const WISHLIST_STORAGE_KEY = 'janora_wishlist_v1';

const FALLBACK_SETTINGS: StoreSettings = {
  announcementEnabled: true,
  announcementText:
    'Complimentary All-India shipping on orders above ₹1,499 · UPI QR & Cash on Delivery available',
  freeShippingThreshold: 1499,
  flatShippingCharge: 79,
  codEnabled: true,
  codFee: 0,
  supportEmail: 'janora.jeweller2026@gmail.com',
  supportPhone: '+91 98737 40730',
  instagramHandle: '@janora.jewels',
  estimatedDispatchNote: 'Orders dispatch within 24–48 business hours after confirmation',
  storeLocation: 'India',
  upiPayeeLabel: 'JANISHA KAUR ANAND · 9873740730@ptsbi',
  upiInstructions:
    'Scan the official Paytm UPI QR code below using any UPI app, pay the exact total amount, then enter your UPI Transaction ID / UTR number and upload the payment screenshot.',
  officialQrUploaded: true,
  officialQrUpdatedAt: null,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>({ page: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);

  // Shopping bag and wishlist persist locally for shopper convenience
  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_STORAGE_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStorage<string[]>(WISHLIST_STORAGE_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description: string;
  } | null>(null);

  // Auth tokens kept strictly in React memory (never stored in localStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  const fetchBootstrap = useCallback(async () => {
    try {
      const resp = await fetch('/api/bootstrap');
      if (!resp.ok) throw new Error('Failed to load storefront');
      const data = (await resp.json()) as BootstrapPayload;
      setCategories(data.categories);
      setProducts(data.products);
      setReviews(data.reviews);
      setSettings(data.settings);
      setLoadError('');
    } catch {
      setLoadError('Unable to load the JANORA catalogue right now. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const navigate = useCallback((next: RoutePath) => {
    setRoute(next);
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const wishlistSet = useMemo(() => new Set(wishlist), [wishlist]);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleAddToCart = (productId: string, quantity = 1) => {
    const product = products.find((p) => p.id === productId);
    if (!product || product.stock <= 0) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { productId, quantity: Math.min(product.stock, quantity) }];
    });
    setCartOpen(true);
    showToast(`Added ${product.name} to bag`);
  };

  const handleBuyNow = (productId: string, quantity = 1) => {
    const product = products.find((p) => p.id === productId);
    if (!product || product.stock <= 0) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { productId, quantity: Math.min(product.stock, quantity) }];
    });
    navigate({ page: 'checkout' });
  };

  const handleUpdateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    const max = product ? product.stock : 50;
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(max, qty) } : i))
    );
  };

  const handleRemoveCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleOrderSuccess = (_order: Order) => {
    setCart([]);
    setAppliedCoupon(null);
    fetchBootstrap();
  };

  // Dedicated full-screen Admin Workspace layout
  if (route.page === 'admin') {
    return (
      <AdminDashboard
        adminToken={adminToken}
        categories={categories}
        onTokenChange={setAdminToken}
        onStoreChanged={fetchBootstrap}
        onExitToStore={() => navigate({ page: 'home' })}
      />
    );
  }

  const activeProduct =
    route.page === 'product'
      ? products.find((p) => p.slug === route.slug || p.id === route.slug)
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF8] text-[#34291F]">
      <Header
        route={route}
        announcementEnabled={settings.announcementEnabled}
        announcementText={settings.announcementText}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        isSignedIn={Boolean(customerProfile)}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          navigate({ page: 'shop', category: 'all' });
        }}
      />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-[1320px] mx-auto px-6 py-24 space-y-6">
            <div className="h-[420px] bg-[#EDE3D5]/55 animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="h-72 bg-[#EDE3D5]/45 animate-pulse" />
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div className="max-w-[600px] mx-auto px-6 py-24 text-center space-y-4">
            <h1 className="font-display text-[34px] text-[#34291F]">JANORA</h1>
            <p className="text-[14px] text-[#7A6B5D]">{loadError}</p>
            <button
              type="button"
              onClick={fetchBootstrap}
              className="px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : route.page === 'home' ? (
          <HomePage
            categories={categories}
            products={products}
            reviews={reviews}
            settings={settings}
            wishlistIds={wishlistSet}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(pid) => handleAddToCart(pid, 1)}
          />
        ) : route.page === 'shop' ? (
          <CatalogPage
            key={`${route.category}-${searchQuery}`}
            selectedCategory={route.category}
            categories={categories}
            products={products}
            initialSearch={searchQuery}
            wishlistIds={wishlistSet}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(pid) => handleAddToCart(pid, 1)}
            onClearSearch={() => setSearchQuery('')}
          />
        ) : route.page === 'product' && activeProduct ? (
          <ProductDetailPage
            key={activeProduct.id}
            product={activeProduct}
            allProducts={products}
            reviews={reviews}
            isWishlisted={wishlistSet.has(activeProduct.id)}
            wishlistIds={wishlistSet}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
          />
        ) : route.page === 'product' ? (
          <div className="max-w-[600px] mx-auto px-6 py-24 text-center space-y-4">
            <h1 className="font-display text-[34px]">Piece not found</h1>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop', category: 'all' })}
              className="px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] cursor-pointer"
            >
              Back to Shop
            </button>
          </div>
        ) : route.page === 'about' ? (
          <AboutPage onNavigate={navigate} />
        ) : route.page === 'reviews' ? (
          <ReviewsPage products={products} reviews={reviews} onNavigate={navigate} />
        ) : route.page === 'contact' ? (
          <ContactPage settings={settings} />
        ) : route.page === 'wishlist' ? (
          <WishlistPage
            products={products}
            wishlistIds={wishlistSet}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(pid) => handleAddToCart(pid, 1)}
          />
        ) : route.page === 'cart' ? (
          <CartPage
            cart={cart}
            products={products}
            settings={settings}
            appliedCoupon={appliedCoupon}
            onApplyCoupon={setAppliedCoupon}
            onUpdateQty={handleUpdateCartQty}
            onRemove={handleRemoveCart}
            onNavigate={navigate}
          />
        ) : route.page === 'checkout' ? (
          <CheckoutPage
            cart={cart}
            products={products}
            settings={settings}
            appliedCoupon={appliedCoupon}
            onApplyCoupon={setAppliedCoupon}
            customerEmail={customerProfile?.email}
            customerName={customerProfile?.name}
            onOrderSuccess={handleOrderSuccess}
            onNavigate={navigate}
          />
        ) : route.page === 'account' ? (
          <AccountPage
            customerToken={customerToken}
            customerProfile={customerProfile}
            onAuthChange={(tok, prof) => {
              setCustomerToken(tok);
              setCustomerProfile(prof);
            }}
            onNavigate={navigate}
          />
        ) : route.page === 'tracking' ? (
          <TrackingPage prefill={route.prefill} />
        ) : route.page === 'privacy' || route.page === 'terms' || route.page === 'shipping' ? (
          <PolicyPage kind={route.page} settings={settings} />
        ) : null}
      </main>

      <Footer settings={settings} onNavigate={navigate} />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={products}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCart}
        onViewCart={() => navigate({ page: 'cart' })}
        onCheckout={() => navigate({ page: 'checkout' })}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#34291F] text-[#FFFDF8] px-5 py-2.5 text-[12px] tracking-[0.04em] shadow-lg animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
