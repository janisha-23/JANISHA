import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CategorySlug } from '../types';

export type RoutePath =
  | { page: 'home' }
  | { page: 'shop'; category: 'all' | CategorySlug }
  | { page: 'product'; slug: string }
  | { page: 'about' }
  | { page: 'reviews' }
  | { page: 'contact' }
  | { page: 'account' }
  | { page: 'wishlist' }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'tracking'; prefill?: string }
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'shipping' }
  | { page: 'admin' };

interface HeaderProps {
  route: RoutePath;
  announcementEnabled: boolean;
  announcementText: string;
  cartCount: number;
  wishlistCount: number;
  isSignedIn: boolean;
  onNavigate: (next: RoutePath) => void;
  onOpenCart: () => void;
  onSearchSubmit: (query: string) => void;
}

const NAV_ITEMS: Array<{ label: string; target: RoutePath; activeKey: string }> = [
  { label: 'Shop All', target: { page: 'shop', category: 'all' }, activeKey: 'all' },
  { label: 'Necklaces', target: { page: 'shop', category: 'necklaces' }, activeKey: 'necklaces' },
  { label: 'Rings', target: { page: 'shop', category: 'rings' }, activeKey: 'rings' },
  { label: 'Bracelets', target: { page: 'shop', category: 'bracelets' }, activeKey: 'bracelets' },
  { label: 'Earrings', target: { page: 'shop', category: 'earrings' }, activeKey: 'earrings' },
];

export function Header({
  route,
  announcementEnabled,
  announcementText,
  cartCount,
  wishlistCount,
  isSignedIn,
  onNavigate,
  onOpenCart,
  onSearchSubmit,
}: HeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchText.trim());
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const activeCategory = route.page === 'shop' ? route.category : '';

  return (
    <div className="sticky top-0 z-40">
      {announcementEnabled && !bannerDismissed && announcementText && (
        <div className="h-9 bg-[#34291F] text-[#FFFDF8] flex items-center justify-center relative px-10">
          <p className="text-[11px] sm:text-[12px] tracking-[0.04em] truncate text-center">
            {announcementText}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#FFFDF8]/70 hover:text-[#FFFDF8] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FFFDF8]/95 backdrop-blur-md border-b border-[#E6DDD0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 -ml-2 text-[#34291F] hover:text-[#C6A15B] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate({ page: 'home' });
              }}
              className="font-display text-[26px] font-semibold tracking-[0.22em] text-[#34291F] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B]"
            >
              JANORA
            </button>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary categories"
            className="hidden md:flex items-center gap-7 lg:gap-9 text-[13px] tracking-[0.04em] text-[#5A4B3E]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeCategory === item.activeKey;
              return (
                <button
                  key={item.activeKey}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#34291F] font-medium'
                      : 'hover:text-[#34291F]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#C6A15B]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Functional utility icons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search jewellery"
              className="p-2.5 text-[#34291F] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'account' })}
              aria-label={isSignedIn ? 'My Account' : 'Sign in'}
              className="p-2.5 text-[#34291F] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'wishlist' })}
              aria-label={`Wishlist (${wishlistCount})`}
              className="relative p-2.5 text-[#34291F] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1 text-[10px] font-medium tabular-nums text-[#34291F]">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping Bag (${cartCount})`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[#34291F] hover:text-[#C6A15B] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} />
              <span className="text-[12px] font-medium tabular-nums whitespace-nowrap">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Inline search bar reveal */}
        {searchOpen && (
          <div className="border-t border-[#E6DDD0] bg-[#FFFFFF] animate-fade-in">
            <form
              onSubmit={handleSearch}
              className="max-w-[720px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-3"
            >
              <Search className="w-4 h-4 text-[#7A6B5D] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search necklaces, heart rings, huggies, tennis bracelets..."
                className="flex-1 bg-transparent text-sm text-[#34291F] placeholder:text-[#7A6B5D] focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-[#34291F] text-[#FFFDF8] hover:bg-[#C6A15B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1 text-[#7A6B5D] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E6DDD0] bg-[#FFFDF8] px-5 py-5 space-y-1 animate-fade-in">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.activeKey}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.target);
                }}
                className="w-full text-left py-2.5 text-[15px] text-[#34291F] border-b border-[#EDE3D5] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 grid grid-cols-2 gap-2 text-[13px] text-[#5A4B3E]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'about' });
                }}
                className="py-2 text-left cursor-pointer"
              >
                About JANORA
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'tracking' });
                }}
                className="py-2 text-left cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'contact' });
                }}
                className="py-2 text-left cursor-pointer"
              >
                Contact Us
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'reviews' });
                }}
                className="py-2 text-left cursor-pointer"
              >
                Customer Reviews
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'admin' });
                }}
                className="py-2 text-left cursor-pointer"
              >
                Admin Login
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
