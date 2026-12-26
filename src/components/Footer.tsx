import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { StoreSettings } from '../types';
import type { RoutePath } from './Header';

interface FooterProps {
  settings: StoreSettings;
  onNavigate: (next: RoutePath) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ type: 'idle' | 'loading' | 'ok' | 'error'; text: string }>({
    type: 'idle',
    text: '',
  });

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus({ type: 'loading', text: '' });
    try {
      const resp = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await resp.json()) as { ok?: boolean; message?: string; error?: string };
      if (!resp.ok) {
        setStatus({ type: 'error', text: data.error || 'Could not subscribe right now.' });
        return;
      }
      setStatus({ type: 'ok', text: data.message || 'Subscribed.' });
      setEmail('');
    } catch {
      setStatus({ type: 'error', text: 'Connection error. Please try again.' });
    }
  };

  return (
    <footer className="bg-[#34291F] text-[#F5EFE6] mt-20">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-[#FFFDF8]/15">
          {/* Brand column */}
          <div className="lg:col-span-4 space-y-5">
            <span className="font-display text-[30px] tracking-[0.24em] text-[#FFFDF8] block">
              JANORA
            </span>
            <p className="font-display italic text-[19px] text-[#E6D1A3]">
              Everyday Elegance. Lasting Shine.
            </p>
            <p className="text-[13px] leading-relaxed text-[#E3DACD] max-w-sm">
              Modern anti-tarnish jewellery thoughtfully curated for effortless everyday
              styling across India. Packed in signature ivory keepsake boxes.
            </p>
            <div className="text-[12px] text-[#C9BDAC] pt-1 space-y-1">
              <p>{settings.supportEmail}</p>
              <p>{settings.supportPhone} · {settings.storeLocation}</p>
              <a
                href={`https://www.instagram.com/${settings.instagramHandle.replace(/^@/, '')}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-[#E6D1A3] hover:text-[#FFFDF8] transition-colors pt-0.5"
              >
                Instagram: {settings.instagramHandle}
              </a>
            </div>
          </div>

          {/* Collections */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-[12px] tracking-[0.14em] uppercase text-[#E6D1A3] mb-4">
              Collections
            </h4>
            {[
              { label: 'Shop All', target: { page: 'shop', category: 'all' } as RoutePath },
              { label: 'Necklaces', target: { page: 'shop', category: 'necklaces' } as RoutePath },
              { label: 'Rings', target: { page: 'shop', category: 'rings' } as RoutePath },
              { label: 'Bracelets', target: { page: 'shop', category: 'bracelets' } as RoutePath },
              { label: 'Earrings', target: { page: 'shop', category: 'earrings' } as RoutePath },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="block text-[13px] text-[#E3DACD] hover:text-[#FFFDF8] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-[12px] tracking-[0.14em] uppercase text-[#E6D1A3] mb-4">
              Care & Info
            </h4>
            {[
              { label: 'About JANORA', target: { page: 'about' } as RoutePath },
              { label: 'Customer Reviews', target: { page: 'reviews' } as RoutePath },
              { label: 'Contact Us', target: { page: 'contact' } as RoutePath },
              { label: 'Track Order', target: { page: 'tracking' } as RoutePath },
              { label: 'My Account', target: { page: 'account' } as RoutePath },
              { label: 'Shipping & Returns', target: { page: 'shipping' } as RoutePath },
              { label: 'Admin Login', target: { page: 'admin' } as RoutePath },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="block text-[13px] text-[#E3DACD] hover:text-[#FFFDF8] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            <h4 className="text-[12px] tracking-[0.14em] uppercase text-[#E6D1A3]">
              Private Invitations
            </h4>
            <p className="text-[13px] leading-relaxed text-[#E3DACD]">
              Receive early access to seasonal launches, styling edits, and exclusive subscriber offers.
            </p>
            <form onSubmit={handleSubscribe} className="flex items-stretch border-b border-[#FFFDF8]/40 focus-within:border-[#C6A15B] transition-colors">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                aria-label="Email address for newsletter"
                className="flex-1 bg-transparent py-2.5 text-[13px] text-[#FFFDF8] placeholder:text-[#C9BDAC] focus:outline-none"
              />
              <button
                type="submit"
                disabled={status.type === 'loading'}
                aria-label="Subscribe"
                className="px-2 text-[#E6D1A3] hover:text-[#FFFDF8] transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            {status.text && (
              <p className={`text-[12px] ${status.type === 'error' ? 'text-[#F3B5A8]' : 'text-[#E6D1A3]'}`}>
                {status.text}
              </p>
            )}
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#C9BDAC]">
          <p>© {new Date().getFullYear()} JANORA. All rights reserved. Prices shown in INR (₹).</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'privacy' })}
              className="hover:text-[#FFFDF8] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'terms' })}
              className="hover:text-[#FFFDF8] transition-colors cursor-pointer"
            >
              Terms & Conditions
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shipping' })}
              className="hover:text-[#FFFDF8] transition-colors cursor-pointer"
            >
              Shipping & Returns
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
