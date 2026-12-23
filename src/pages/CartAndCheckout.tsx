import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  ImagePlus,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { CartItem, Order, PaymentMethod, Product, StoreSettings } from '../types';
import { formatINR } from '../utils/format';
import type { RoutePath } from '../components/Header';
import { JewelleryVisual } from '../components/JewelleryArt';
import { ProductCard } from '../components/ProductCard';

interface WishlistPageProps {
  products: Product[];
  wishlistIds: Set<string>;
  onNavigate: (next: RoutePath) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (productId: string) => void;
}

export function WishlistPage({
  products,
  wishlistIds,
  onNavigate,
  onToggleWishlist,
  onAddToCart,
}: WishlistPageProps) {
  const saved = products.filter((p) => wishlistIds.has(p.id));
  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-14 animate-fade-in">
      <h1 className="font-display text-[38px] lg:text-[46px] font-medium text-[#34291F] mb-2">
        Your Wishlist
      </h1>
      <p className="text-[14px] text-[#7A6B5D] mb-10 tabular-nums">
        {saved.length} saved {saved.length === 1 ? 'piece' : 'pieces'}
      </p>
      {saved.length === 0 ? (
        <div className="py-20 text-center bg-[#F9F5EE] border border-[#EDE3D5] space-y-4">
          <p className="font-display text-[28px] text-[#34291F]">No saved pieces yet</p>
          <p className="text-[14px] text-[#7A6B5D]">
            Tap the heart icon on any piece to curate your personal collection.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop', category: 'all' })}
            className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
          >
            Explore Jewellery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
          {saved.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWishlisted
              onSelect={(slug) => onNavigate({ page: 'product', slug })}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface CartPageProps {
  cart: CartItem[];
  products: Product[];
  settings: StoreSettings;
  appliedCoupon: { code: string; discountAmount: number; description: string } | null;
  onApplyCoupon: (coupon: { code: string; discountAmount: number; description: string } | null) => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onNavigate: (next: RoutePath) => void;
}

export function CartPage({
  cart,
  products,
  settings,
  appliedCoupon,
  onApplyCoupon,
  onUpdateQty,
  onRemove,
  onNavigate,
}: CartPageProps) {
  const [couponInput, setCouponInput] = useState(appliedCoupon?.code || '');
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const lines = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter((x): x is { item: CartItem; product: Product } => Boolean(x));

  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping =
    afterDiscount === 0 || afterDiscount >= settings.freeShippingThreshold
      ? 0
      : settings.flatShippingCharge;
  const total = afterDiscount + shipping;

  const handleCoupon = async (e: FormEvent) => {
    e.preventDefault();
    setCouponMsg(null);
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput, subtotal }),
      });
      const data = (await resp.json()) as {
        valid?: boolean;
        coupon?: { code: string; description: string; discountAmount: number };
        error?: string;
      };
      if (!resp.ok || !data.valid || !data.coupon) {
        onApplyCoupon(null);
        setCouponMsg({ ok: false, text: data.error || 'Coupon could not be applied.' });
        return;
      }
      onApplyCoupon(data.coupon);
      setCouponMsg({ ok: true, text: `Applied ${data.coupon.code}: ${data.coupon.description}` });
    } catch {
      setCouponMsg({ ok: false, text: 'Unable to validate coupon right now.' });
    }
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-10 py-14 animate-fade-in">
      <h1 className="font-display text-[38px] lg:text-[46px] font-medium text-[#34291F] mb-8">
        Shopping Cart
      </h1>

      {lines.length === 0 ? (
        <div className="py-20 text-center bg-[#F9F5EE] border border-[#EDE3D5] space-y-4">
          <p className="font-display text-[28px] text-[#34291F]">Your shopping cart is empty</p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop', category: 'all' })}
            className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
          >
            Browse Jewellery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 divide-y divide-[#E6DDD0] border-y border-[#E6DDD0]">
            {lines.map(({ item, product }) => (
              <div key={product.id} className="py-6 flex gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'product', slug: product.slug })}
                  className="w-24 h-24 shrink-0 border border-[#EAE1D5] overflow-hidden cursor-pointer"
                >
                  <JewelleryVisual
                    illustrationKey={product.illustrationKey}
                    customImageUrl={product.customImageUrl}
                    alt={product.name}
                    className="w-full h-full"
                  />
                </button>
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-[22px] font-medium text-[#34291F]">
                      {product.name}
                    </h2>
                    <p className="text-[12px] text-[#7A6B5D]">{product.subcategory} · {product.sku}</p>
                    <p className="text-[14px] text-[#34291F] font-medium mt-1 tabular-nums">
                      {formatINR(product.price)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="inline-flex items-center border border-[#D8CBB8]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, item.quantity - 1)}
                        className="px-3 py-1.5 hover:bg-[#F6F0E6] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-[13px] font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, Math.min(product.stock, item.quantity + 1))}
                        className="px-3 py-1.5 hover:bg-[#F6F0E6] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[15px] font-semibold text-[#34291F] tabular-nums w-20 text-right">
                      {formatINR(product.price * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemove(product.id)}
                      aria-label={`Remove ${product.name}`}
                      className="text-[#7A6B5D] hover:text-[#9F3A26] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-[#F9F5EE] border border-[#E6DDD0] p-6 space-y-5">
              <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                Order Summary
              </h2>

              <form onSubmit={handleCoupon} className="space-y-2">
                <label className="block text-[12px] text-[#5A4B3E]">Coupon Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="JANORA10"
                    className="flex-1 bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] uppercase focus:outline-none focus:border-[#C6A15B]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 border border-[#34291F] text-[#34291F] text-[12px] font-medium hover:bg-[#34291F] hover:text-[#FFFDF8] transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponMsg && (
                  <p className={`text-[12px] ${couponMsg.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                    {couponMsg.text}
                  </p>
                )}
              </form>

              <dl className="space-y-2.5 text-[14px] border-t border-[#E6DDD0] pt-4">
                <div className="flex justify-between">
                  <dt className="text-[#5A4B3E]">Subtotal</dt>
                  <dd className="tabular-nums text-[#34291F]">{formatINR(subtotal)}</dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#A6823F]">
                    <dt>Discount ({appliedCoupon?.code})</dt>
                    <dd className="tabular-nums">− {formatINR(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#5A4B3E]">Shipping</dt>
                  <dd className="tabular-nums text-[#34291F]">
                    {shipping === 0 ? 'Complimentary' : formatINR(shipping)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[#E6DDD0] pt-3 text-[16px] font-semibold">
                  <dt>Estimated Total</dt>
                  <dd className="tabular-nums">{formatINR(total)}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => onNavigate({ page: 'checkout' })}
                className="w-full py-3.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.06em] hover:bg-[#C6A15B] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
              <p className="text-[11px] text-[#7A6B5D] text-center">
                Accepted: Official Paytm UPI QR Code or Cash on Delivery (COD)
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

interface CheckoutPageProps {
  cart: CartItem[];
  products: Product[];
  settings: StoreSettings;
  appliedCoupon: { code: string; discountAmount: number; description: string } | null;
  onApplyCoupon: (coupon: { code: string; discountAmount: number; description: string } | null) => void;
  customerEmail?: string;
  customerName?: string;
  onOrderSuccess: (order: Order) => void;
  onNavigate: (next: RoutePath) => void;
}

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

export function CheckoutPage({
  cart,
  products,
  settings,
  appliedCoupon,
  onApplyCoupon,
  customerEmail = '',
  customerName = '',
  onOrderSuccess,
  onNavigate,
}: CheckoutPageProps) {
  const [name, setName] = useState(customerName);
  const [email, setEmail] = useState(customerEmail);
  const [phone, setPhone] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [notes, setNotes] = useState('');

  const [couponInput, setCouponInput] = useState(appliedCoupon?.code || '');
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI_QR');
  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string>('');
  const [screenshotName, setScreenshotName] = useState<string>('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [pincodeInfo, setPincodeInfo] = useState<string | null>(null);

  const lines = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter((x): x is { item: CartItem; product: Product } => Boolean(x));

  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount >= settings.freeShippingThreshold ? 0 : settings.flatShippingCharge;
  const codFee = paymentMethod === 'COD' && settings.codEnabled ? Math.max(0, settings.codFee || 0) : 0;
  const total = afterDiscount + shipping + codFee;

  const verifyPincode = async (val: string) => {
    setPincode(val);
    setPincodeInfo(null);
    if (/^[1-9][0-9]{5}$/.test(val)) {
      try {
        const resp = await fetch(`/api/shipping/pincode/${val}`);
        const data = (await resp.json()) as {
          serviceable?: boolean;
          region?: string;
          estimatedDelivery?: string;
        };
        if (data.serviceable) {
          setPincodeInfo(`${data.region} · Estimated ${data.estimatedDelivery}`);
        }
      } catch {
        // Silent helper
      }
    }
  };

  const handleApplyCoupon = async () => {
    setCouponMsg(null);
    if (!couponInput.trim()) {
      onApplyCoupon(null);
      return;
    }
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput, subtotal }),
      });
      const data = (await resp.json()) as {
        valid?: boolean;
        coupon?: { code: string; description: string; discountAmount: number };
        error?: string;
      };
      if (!resp.ok || !data.valid || !data.coupon) {
        onApplyCoupon(null);
        setCouponMsg({ ok: false, text: data.error || 'Coupon could not be applied.' });
        return;
      }
      onApplyCoupon(data.coupon);
      setCouponMsg({ ok: true, text: `Applied ${data.coupon.code}: ${data.coupon.description}` });
    } catch {
      setCouponMsg({ ok: false, text: 'Unable to validate coupon right now.' });
    }
  };

  const handleScreenshotChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload your payment screenshot as a PNG, JPEG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setError('Payment screenshot must be smaller than 5 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setScreenshotDataUrl(String(reader.result || ''));
      setScreenshotName(file.name);
    };
    reader.readAsDataURL(file);
  };

  if (submittedOrder) {
    const isCod = submittedOrder.paymentMethod === 'COD';
    return (
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-16 animate-fade-in">
        <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-8 sm:p-10 space-y-6 text-center">
          {isCod ? (
            <CheckCircle2 className="w-10 h-10 text-[#C6A15B] mx-auto" strokeWidth={1.5} />
          ) : (
            <Clock className="w-10 h-10 text-[#C6A15B] mx-auto" strokeWidth={1.5} />
          )}
          <div>
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-2">
              {isCod ? 'Cash on Delivery Order Placed' : 'Payment Verification Pending'}
            </p>
            <h1 className="font-display text-[36px] font-medium text-[#34291F]">
              Thank you, {submittedOrder.customerName.split(' ')[0]}
            </h1>
            <p className="text-[14px] text-[#5A4B3E] mt-2">
              Order <strong className="font-mono-tabular">{submittedOrder.orderNumber}</strong> · Tracking{' '}
              <strong className="font-mono-tabular">{submittedOrder.trackingNumber}</strong>
            </p>
            <p className="text-[13px] text-[#7A6B5D] mt-3 max-w-[480px] mx-auto leading-relaxed">
              {isCod ? (
                <>
                  Your Cash on Delivery order has been confirmed. Please keep{' '}
                  <strong className="text-[#34291F] tabular-nums">{formatINR(submittedOrder.total)}</strong>{' '}
                  ready when our courier arrives.
                </>
              ) : (
                <>
                  Your UPI Transaction ID and payment screenshot have been received privately. Your order will move to{' '}
                  <strong className="text-[#34291F]">Payment Confirmed</strong> only after JANORA Owner verifies receipt in the receiving bank account.
                </>
              )}
            </p>
          </div>

          <div className="border-y border-[#EDE3D5] py-5 text-left text-[13px] space-y-2">
            <div className="flex justify-between gap-4">
              <span className="text-[#7A6B5D]">Order Status</span>
              <span className="text-[#A6823F] font-medium text-right">{submittedOrder.orderStatus}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#7A6B5D]">Payment Method</span>
              <span className="text-[#34291F] font-medium text-right">
                {isCod ? 'Cash on Delivery (COD)' : 'Paytm UPI QR Code'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#7A6B5D]">Payment Status</span>
              <span className="text-[#34291F] text-right">{submittedOrder.paymentStatus}</span>
            </div>
            {!isCod && submittedOrder.upiTransactionId && (
              <div className="flex justify-between gap-4">
                <span className="text-[#7A6B5D]">UPI Transaction / UTR</span>
                <span className="font-mono-tabular text-[#34291F] text-right">
                  {submittedOrder.upiTransactionId}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#7A6B5D]">Delivering To</span>
              <span className="text-[#34291F] text-right">
                {submittedOrder.city}, {submittedOrder.state} ({submittedOrder.pincode})
              </span>
            </div>
            <div className="flex justify-between text-[15px] font-semibold pt-2 border-t border-[#EDE3D5]">
              <span>{isCod ? 'Amount Due on Delivery' : 'Submitted Amount'}</span>
              <span className="tabular-nums">{formatINR(submittedOrder.total)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'tracking', prefill: submittedOrder.orderNumber })}
              className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop', category: 'all' })}
              className="px-6 py-3 border border-[#D8CBB8] text-[#34291F] text-[13px] font-medium hover:border-[#34291F] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-[36px] text-[#34291F]">Your bag is empty</h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop', category: 'all' })}
          className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const commonPayload = {
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      addressLine1: address1,
      addressLine2: address2,
      city,
      state: stateName,
      pincode,
      notes,
      couponCode: appliedCoupon?.code || '',
      items: cart,
    };

    if (paymentMethod === 'COD') {
      if (!settings.codEnabled) {
        setError('Cash on Delivery is currently unavailable. Please pay using the Paytm UPI QR code.');
        return;
      }
      setSubmitting(true);
      try {
        const resp = await fetch('/api/orders/cod', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(commonPayload),
        });
        const data = (await resp.json()) as { order?: Order; error?: string };
        if (!resp.ok || !data.order) {
          setError(data.error || 'Could not place Cash on Delivery order.');
          return;
        }
        setSubmittedOrder(data.order);
        onOrderSuccess(data.order);
      } catch {
        setError('Connection error while placing your order. Please try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!settings.officialQrUploaded) {
      setError('The official Paytm UPI QR code is not available yet. Please select Cash on Delivery.');
      return;
    }

    const cleanedUtr = upiTransactionId.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{8,35}$/.test(cleanedUtr)) {
      setError('Please enter your valid UPI Transaction ID / UTR number (8–35 letters or digits).');
      return;
    }

    if (!screenshotDataUrl) {
      setError('Please upload your payment screenshot as proof before submitting your order.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/orders/upi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...commonPayload,
          upiTransactionId: cleanedUtr,
          screenshotDataUrl,
        }),
      });
      const data = (await resp.json()) as { order?: Order; error?: string };
      if (!resp.ok || !data.order) {
        setError(data.error || 'Could not submit payment details. Please verify all fields.');
        return;
      }
      setSubmittedOrder(data.order);
      onOrderSuccess(data.order);
    } catch {
      setError('Connection error while submitting payment details. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const qrImageSrc = `/api/payment/qr?t=${encodeURIComponent(settings.officialQrUpdatedAt || '1')}`;

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-16 animate-fade-in">
      <div className="mb-8">
        <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F] mb-1">
          Paytm UPI QR &amp; Cash on Delivery
        </p>
        <h1 className="font-display text-[36px] lg:text-[46px] font-medium text-[#34291F]">
          Checkout
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Delivery Details */}
          <section className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-[24px] font-medium text-[#34291F]">
              1. Delivery Details (All India)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Mobile Number (+91)</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit number"
                  className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Address Line 1</label>
              <input
                type="text"
                required
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                placeholder="House / Flat, Building, Street"
                className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Landmark / Area (Optional)</label>
              <input
                type="text"
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">State</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#5A4B3E] mb-1">Pincode</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pincode}
                  onChange={(e) => verifyPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="400001"
                  className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] tabular-nums focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
            </div>
            {pincodeInfo && (
              <p className="text-[12px] text-[#5A4B3E] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#A6823F]" />
                <span>{pincodeInfo}</span>
              </p>
            )}
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Gift Note / Delivery Instructions (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
          </section>

          {/* Step 2: ONLY Two Allowed Payment Methods */}
          <section className="bg-[#FFFFFF] border border-[#C6A15B] p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#EDE3D5] pb-4">
              <h2 className="font-display text-[24px] font-medium text-[#34291F]">
                2. Select Payment Method
              </h2>
              <p className="text-[12px] text-[#7A6B5D] mt-0.5">
                Choose between our official Paytm UPI QR Code or Cash on Delivery (COD)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('UPI_QR');
                  setError('');
                }}
                className={`p-4 border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                  paymentMethod === 'UPI_QR'
                    ? 'border-[#C6A15B] bg-[#F9F5EE]'
                    : 'border-[#E6DDD0] bg-[#FFFFFF] hover:border-[#D8CBB8]'
                }`}
              >
                <QrCode className="w-5 h-5 text-[#A6823F] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div>
                  <p className="text-[14px] font-medium text-[#34291F]">Paytm UPI QR Code</p>
                  <p className="text-[11px] text-[#7A6B5D] mt-0.5">
                    Scan official QR &amp; upload screenshot proof
                  </p>
                </div>
              </button>

              {settings.codEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('COD');
                    setError('');
                  }}
                  className={`p-4 border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                    paymentMethod === 'COD'
                      ? 'border-[#C6A15B] bg-[#F9F5EE]'
                      : 'border-[#E6DDD0] bg-[#FFFFFF] hover:border-[#D8CBB8]'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-[#A6823F] shrink-0 mt-0.5" strokeWidth={1.6} />
                  <div>
                    <p className="text-[14px] font-medium text-[#34291F]">Cash on Delivery</p>
                    <p className="text-[11px] text-[#7A6B5D] mt-0.5">
                      {settings.codFee > 0
                        ? `Pay cash at doorstep (+${formatINR(settings.codFee)} fee)`
                        : 'Pay cash when your order arrives · No extra fee'}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Highlighted Payable Amount */}
            <div className="bg-[#F9F5EE] border border-[#EDE3D5] px-5 py-4 flex items-center justify-between gap-4">
              <span className="text-[13px] font-medium text-[#5A4B3E]">
                {paymentMethod === 'COD' ? 'Amount Payable on Delivery' : 'Total Payable Amount'}
              </span>
              <span className="font-mono-tabular text-[24px] font-semibold text-[#34291F]">
                {formatINR(total)}
              </span>
            </div>

            {paymentMethod === 'UPI_QR' ? (
              <div className="space-y-5">
                {settings.officialQrUploaded ? (
                  <div className="space-y-4">
                    <p className="text-[13px] text-[#5A4B3E] leading-relaxed">
                      {settings.upiInstructions}
                    </p>
                    <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-5 sm:p-6 text-center space-y-3">
                      <p className="text-[12px] tracking-[0.12em] uppercase text-[#A6823F] font-medium">
                        {settings.upiPayeeLabel}
                      </p>
                      <div className="mx-auto flex items-center justify-center">
                        <img
                          src={qrImageSrc}
                          alt="JANORA Official Paytm UPI QR Code"
                          className="max-w-[290px] w-full h-auto object-contain mx-auto"
                        />
                      </div>
                      <p className="text-[12px] text-[#7A6B5D]">
                        Pay exactly <strong className="text-[#34291F] tabular-nums">{formatINR(total)}</strong> and save a screenshot of the completed transaction.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#F9F5EE] border border-[#E7C2B9] p-5 flex items-start gap-3 text-[13px] text-[#5A4B3E]">
                    <AlertCircle className="w-5 h-5 text-[#9F3A26] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium text-[#34291F]">
                        Official Paytm UPI QR Code Unavailable
                      </p>
                      <p className="text-[#7A6B5D] leading-relaxed">
                        Please choose Cash on Delivery above or check back once JANORA Owner restores the official Paytm QR code.
                      </p>
                    </div>
                  </div>
                )}

                {/* Required Payment Verification Inputs */}
                <div className="space-y-4 pt-2 border-t border-[#EDE3D5]">
                  <div>
                    <label htmlFor="upi-utr-input" className="block text-[12px] font-medium text-[#34291F] mb-1">
                      UPI Transaction ID / UTR Number <span className="text-[#9F3A26]">*</span>
                    </label>
                    <input
                      id="upi-utr-input"
                      type="text"
                      required={paymentMethod === 'UPI_QR'}
                      value={upiTransactionId}
                      onChange={(e) => setUpiTransactionId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 35))}
                      placeholder="Enter 12-digit UTR or UPI Transaction ID"
                      className="w-full border border-[#D8CBB8] px-3.5 py-2.5 text-[14px] font-mono-tabular uppercase focus:outline-none focus:border-[#C6A15B]"
                    />
                    <p className="text-[11px] text-[#7A6B5D] mt-1">
                      Find this on your Paytm, PhonePe, Google Pay, or bank UPI receipt after paying.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#34291F] mb-1.5">
                      Upload Payment Screenshot Proof <span className="text-[#9F3A26]">*</span>
                    </label>
                    {screenshotDataUrl ? (
                      <div className="border border-[#E6DDD0] bg-[#F9F5EE] p-3 flex items-center gap-4">
                        <img
                          src={screenshotDataUrl}
                          alt="Uploaded payment proof preview"
                          className="w-16 h-16 object-contain bg-[#FFFFFF] border border-[#EDE3D5] shrink-0"
                        />
                        <div className="flex-1 min-w-0 text-[12px]">
                          <p className="text-[#34291F] font-medium truncate flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#A6823F] shrink-0" />
                            <span className="truncate">{screenshotName}</span>
                          </p>
                          <p className="text-[#7A6B5D] mt-0.5">Stored privately for owner verification only.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setScreenshotDataUrl('');
                            setScreenshotName('');
                          }}
                          aria-label="Remove screenshot"
                          className="p-1.5 text-[#7A6B5D] hover:text-[#9F3A26] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-[#C6A15B] bg-[#F9F5EE]/70 px-4 py-6 text-center cursor-pointer hover:bg-[#F9F5EE] transition-colors">
                        <ImagePlus className="w-5 h-5 text-[#A6823F]" strokeWidth={1.6} />
                        <span className="text-[13px] font-medium text-[#34291F]">
                          Tap to upload payment screenshot
                        </span>
                        <span className="text-[11px] text-[#7A6B5D]">
                          PNG, JPEG, or WebP · Max 5 MB · Stored securely &amp; privately
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleScreenshotChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="text-[12px] text-[#5A4B3E] bg-[#F9F5EE] border border-[#EDE3D5] p-3.5 leading-relaxed">
                    Orders are created as <strong className="text-[#34291F]">Payment Verification Pending</strong> and confirmed only after JANORA Owner verifies the transaction in the receiving bank account.
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#F9F5EE] border border-[#EDE3D5] p-5 space-y-2 text-[13px] text-[#5A4B3E]">
                <p className="font-medium text-[#34291F]">
                  Cash on Delivery Selected
                </p>
                <p className="leading-relaxed">
                  No advance payment or screenshot is required. Your order will be placed right away and you can pay{' '}
                  <strong className="text-[#34291F] tabular-nums">{formatINR(total)}</strong> in cash when your JANORA parcel arrives.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-[#F9F5EE] border border-[#E6DDD0] p-6 sm:p-7 space-y-5">
          <h2 className="font-display text-[24px] font-medium text-[#34291F]">
            Order Summary
          </h2>
          <div className="divide-y divide-[#E6DDD0] max-h-[260px] overflow-y-auto pr-1">
            {lines.map(({ item, product }) => (
              <div key={product.id} className="py-3 flex items-center gap-3">
                <div className="w-12 h-12 shrink-0 border border-[#E6DDD0] overflow-hidden">
                  <JewelleryVisual
                    illustrationKey={product.illustrationKey}
                    customImageUrl={product.customImageUrl}
                    alt={product.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 min-w-0 text-[13px]">
                  <p className="text-[#34291F] font-medium truncate">{product.name}</p>
                  <p className="text-[#7A6B5D] tabular-nums">Qty {item.quantity}</p>
                </div>
                <span className="text-[13px] font-medium tabular-nums">
                  {formatINR(product.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Inline Coupon Code */}
          <div className="border-t border-[#E6DDD0] pt-4 space-y-2">
            <label className="block text-[12px] text-[#5A4B3E]">Coupon Code</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="JANORA10"
                className="flex-1 bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] uppercase focus:outline-none focus:border-[#C6A15B]"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 border border-[#34291F] text-[#34291F] text-[12px] font-medium hover:bg-[#34291F] hover:text-[#FFFDF8] transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponMsg && (
              <p className={`text-[12px] ${couponMsg.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                {couponMsg.text}
              </p>
            )}
          </div>

          <dl className="space-y-2 text-[14px] border-t border-[#E6DDD0] pt-4">
            <div className="flex justify-between">
              <dt className="text-[#5A4B3E]">Subtotal</dt>
              <dd className="tabular-nums">{formatINR(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#A6823F]">
                <dt>Coupon ({appliedCoupon?.code})</dt>
                <dd className="tabular-nums">− {formatINR(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#5A4B3E]">All-India Shipping</dt>
              <dd className="tabular-nums">{shipping === 0 ? 'Complimentary' : formatINR(shipping)}</dd>
            </div>
            {codFee > 0 && (
              <div className="flex justify-between">
                <dt className="text-[#5A4B3E]">COD Convenience Fee</dt>
                <dd className="tabular-nums">{formatINR(codFee)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E6DDD0] pt-3 text-[16px] font-semibold">
              <dt>{paymentMethod === 'COD' ? 'Pay on Delivery' : 'Total Payable'}</dt>
              <dd className="tabular-nums">{formatINR(total)}</dd>
            </div>
          </dl>

          {error && (
            <p className="text-[13px] text-[#9F3A26] bg-[#FFFFFF] border border-[#E7C2B9] p-3 leading-relaxed">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || (paymentMethod === 'UPI_QR' && !settings.officialQrUploaded)}
            className="w-full py-3.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.06em] hover:bg-[#C6A15B] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? paymentMethod === 'COD'
                ? 'Placing COD Order...'
                : 'Submitting Payment Details...'
              : paymentMethod === 'COD'
              ? `Place COD Order · ${formatINR(total)}`
              : 'Submit Payment Details'}
          </button>

          <p className="text-[11px] text-[#7A6B5D] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#A6823F] shrink-0" />
            <span>
              {paymentMethod === 'COD'
                ? 'Direct Cash on Delivery · Zero card details needed'
                : 'Manual bank verification · Proof images stored privately'}
            </span>
          </p>
        </aside>
      </form>
    </div>
  );
}
