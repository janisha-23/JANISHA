import { Package, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { CustomerProfile, Order } from '../types';
import { formatDate, formatDateTime, formatINR } from '../utils/format';
import type { RoutePath } from '../components/Header';

interface AccountPageProps {
  customerToken: string | null;
  customerProfile: CustomerProfile | null;
  onAuthChange: (token: string | null, profile: CustomerProfile | null) => void;
  onNavigate: (next: RoutePath) => void;
}

export function AccountPage({
  customerToken,
  customerProfile,
  onAuthChange,
  onNavigate,
}: AccountPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!customerToken) {
      setOrders([]);
      return;
    }
    fetch('/api/account/orders', {
      headers: { Authorization: `Bearer ${customerToken}` },
    })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d: { orders?: Order[] }) => setOrders(d.orders || []))
      .catch(() => setOrders([]));
  }, [customerToken]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/account/login' : '/api/account/register';
      const body = mode === 'login' ? { email, password } : { name, email, phone, password };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as { token?: string; profile?: CustomerProfile; error?: string };
      if (!resp.ok || !data.token || !data.profile) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthChange(data.token, data.profile);
      setPassword('');
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (customerToken) {
      await fetch('/api/account/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
      }).catch(() => {});
    }
    onAuthChange(null, null);
  };

  if (customerProfile && customerToken) {
    return (
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-14 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E6DDD0]">
          <div>
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-1">
              My Account
            </p>
            <h1 className="font-display text-[38px] font-medium text-[#34291F]">
              Welcome, {customerProfile.name}
            </h1>
            <p className="text-[13px] text-[#7A6B5D] mt-1">
              {customerProfile.email} {customerProfile.phone ? `· +91 ${customerProfile.phone}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2 border border-[#D8CBB8] text-[12px] font-medium text-[#34291F] hover:border-[#34291F] transition-colors self-start sm:self-auto cursor-pointer"
          >
            Sign Out
          </button>
        </div>

        <div className="mt-10">
          <h2 className="font-display text-[28px] font-medium text-[#34291F] mb-6">
            Order History
          </h2>
          {orders.length === 0 ? (
            <div className="bg-[#F9F5EE] border border-[#EDE3D5] p-10 text-center space-y-4">
              <p className="text-[14px] text-[#5A4B3E]">
                You haven&rsquo;t placed an order with this account email yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop', category: 'all' })}
                className="px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div key={ord.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-[14px] font-medium text-[#34291F]">
                      {ord.orderNumber} · {ord.orderStatus}
                    </p>
                    <p className="text-[12px] text-[#7A6B5D]">
                      {formatDate(ord.createdAt)} · {ord.items.length} item(s) · {ord.paymentStatus}
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <span className="text-[15px] font-semibold tabular-nums">
                      {formatINR(ord.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'tracking', prefill: ord.orderNumber })}
                      className="text-[12px] text-[#A6823F] border-b border-[#C6A15B] pb-0.5 cursor-pointer whitespace-nowrap"
                    >
                      Track Order
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[460px] mx-auto px-4 py-16 animate-fade-in">
      <div className="text-center mb-8">
        <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F] mb-2">
          JANORA Account
        </p>
        <h1 className="font-display text-[36px] font-medium text-[#34291F]">
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </h1>
      </div>

      <div className="flex bg-[#EDE3D5]/70 p-1 mb-6">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`flex-1 py-2 text-[12px] font-medium transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-[#FFFFFF] text-[#34291F]' : 'text-[#5A4B3E]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError('');
          }}
          className={`flex-1 py-2 text-[12px] font-medium transition-colors cursor-pointer ${
            mode === 'register' ? 'bg-[#FFFFFF] text-[#34291F]' : 'text-[#5A4B3E]'
          }`}
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#FFFFFF] border border-[#E6DDD0] p-7 space-y-4">
        {mode === 'register' && (
          <>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Full Name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]" />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Mobile Number</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]" />
            </div>
          </>
        )}
        <div>
          <label className="block text-[12px] text-[#5A4B3E] mb-1">Email Address</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]" />
        </div>
        <div>
          <label className="block text-[12px] text-[#5A4B3E] mb-1">Password</label>
          <input type="password" required minLength={mode === 'register' ? 6 : 1} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-[#D8CBB8] px-3 py-2.5 text-[14px] focus:outline-none focus:border-[#C6A15B]" />
        </div>

        {error && <p className="text-[12px] text-[#9F3A26]">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>
    </div>
  );
}

interface TrackedOrderView {
  orderNumber: string;
  trackingNumber: string;
  customerFirstName: string;
  city: string;
  state: string;
  pincode: string;
  items: Order['items'];
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  upiRefMasked?: string;
  orderStatus: string;
  timeline: Order['timeline'];
  createdAt: string;
  updatedAt: string;
}

export function TrackingPage({ prefill = '' }: { prefill?: string }) {
  const [query, setQuery] = useState(prefill);
  const [order, setOrder] = useState<TrackedOrderView | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLookup = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const resp = await fetch(`/api/orders/track?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { order?: TrackedOrderView; error?: string };
      if (!resp.ok || !data.order) {
        setError(data.error || 'Order not found.');
        return;
      }
      setOrder(data.order);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (prefill) performLookup(prefill);
  }, [prefill]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    performLookup(query);
  };

  return (
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-14 lg:py-20 animate-fade-in">
      <div className="text-center mb-10">
        <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F] mb-2">
          All-India Shipment Tracking
        </p>
        <h1 className="font-display text-[38px] lg:text-[46px] font-medium text-[#34291F]">
          Track Your Order
        </h1>
        <p className="text-[14px] text-[#7A6B5D] mt-2">
          Enter your order number (e.g. JNR-1001) or tracking ID (e.g. JNTRACK85001).
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7A6B5D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            placeholder="Order number or tracking ID"
            className="w-full bg-[#FFFFFF] border border-[#D8CBB8] pl-10 pr-4 py-3 text-[14px] font-mono-tabular focus:outline-none focus:border-[#C6A15B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-7 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors whitespace-nowrap cursor-pointer"
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div className="p-5 bg-[#FFFFFF] border border-[#E7C2B9] text-[13px] text-[#9F3A26] text-center">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-[#FFFFFF] border border-[#E6DDD0] p-7 sm:p-9 space-y-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDE3D5] pb-5">
            <div>
              <p className="text-[12px] text-[#7A6B5D]">Order Number</p>
              <p className="font-mono-tabular text-[20px] font-medium text-[#34291F]">
                {order.orderNumber}
              </p>
              <p className="text-[12px] text-[#7A6B5D] mt-1 font-mono-tabular">
                Tracking: {order.trackingNumber}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[12px] text-[#7A6B5D]">Current Status</p>
              <p
                className={`text-[16px] font-semibold ${
                  order.orderStatus === 'Payment Rejected' ? 'text-[#9F3A26]' : 'text-[#A6823F]'
                }`}
              >
                {order.orderStatus}
              </p>
              <p className="text-[12px] text-[#5A4B3E] mt-1">
                Payment: {order.paymentStatus}
                {order.upiRefMasked ? ` (Ref ${order.upiRefMasked})` : ''}
              </p>
              <p className="text-[12px] text-[#7A6B5D] mt-0.5">
                Destination: {order.city}, {order.state} ({order.pincode})
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-[12px] tracking-[0.14em] uppercase text-[#7A6B5D] mb-4">
              Fulfilment Timeline
            </h2>
            <ol className="space-y-4 border-l border-[#E6DDD0] pl-5 ml-1">
              {[...order.timeline].reverse().map((ev, idx) => (
                <li key={idx} className="relative">
                  <span className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-[#C6A15B]" />
                  <p className="text-[14px] font-medium text-[#34291F]">{ev.status}</p>
                  <p className="text-[13px] text-[#5A4B3E] mt-0.5">{ev.note}</p>
                  <p className="text-[11px] text-[#7A6B5D] mt-0.5">{formatDateTime(ev.timestamp)}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="border-t border-[#EDE3D5] pt-5">
            <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] text-[#7A6B5D] mb-3">
              <Package className="w-3.5 h-3.5" />
              <span>Items in Package</span>
            </div>
            <div className="space-y-2 text-[13px]">
              {order.items.map((it) => (
                <div key={it.sku} className="flex justify-between">
                  <span className="text-[#34291F]">
                    {it.name} × {it.quantity}
                  </span>
                  <span className="tabular-nums text-[#5A4B3E]">
                    {formatINR(it.price * it.quantity)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-3 border-t border-[#EDE3D5] font-semibold text-[#34291F]">
                <span>Total ({order.paymentStatus})</span>
                <span className="tabular-nums">{formatINR(order.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
