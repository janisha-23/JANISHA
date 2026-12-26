import { ArrowRight, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Category, Product, Review, StoreSettings } from '../types';
import { MEDIA } from '../utils/format';
import type { RoutePath } from '../components/Header';
import { StudioPhoto } from '../components/JewelleryArt';
import { ProductCard } from '../components/ProductCard';

interface HomePageProps {
  categories: Category[];
  products: Product[];
  reviews: Review[];
  settings: StoreSettings;
  wishlistIds: Set<string>;
  onNavigate: (next: RoutePath) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (productId: string) => void;
}

export function HomePage({
  categories,
  products,
  reviews,
  settings,
  wishlistIds,
  onNavigate,
  onToggleWishlist,
  onAddToCart,
}: HomePageProps) {
  const [activeTab, setActiveTab] = useState<'bestsellers' | 'new' | 'trending'>('bestsellers');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterNote, setNewsletterNote] = useState<{ ok: boolean; text: string } | null>(null);

  const bestsellers = products.filter((p) => p.isBestseller).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const trending = products.filter((p) => p.isTrending).slice(0, 4);
  const exclusive = products.filter((p) => p.isExclusive).slice(0, 4);

  const featuredReviews = reviews.filter((r) => r.isFeatured).slice(0, 3);
  const shownReviews = featuredReviews.length > 0 ? featuredReviews : reviews.slice(0, 3);

  const tabProducts =
    activeTab === 'bestsellers' ? bestsellers : activeTab === 'new' ? newArrivals : trending;

  const handleNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      const resp = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      if (!resp.ok) {
        setNewsletterNote({ ok: false, text: data.error || 'Subscription failed.' });
        return;
      }
      setNewsletterNote({ ok: true, text: data.message || 'Subscribed to JANORA.' });
      setNewsletterEmail('');
    } catch {
      setNewsletterNote({ ok: false, text: 'Unable to reach server. Please try again.' });
    }
  };

  return (
    <div className="animate-fade-in">
      {/* 1. Large Hero Banner using real JANORA silk flatlay */}
      <section className="relative h-[560px] lg:h-[640px] w-full overflow-hidden bg-[#EDE3D5]">
        <StudioPhoto
          src={MEDIA.hero}
          alt="JANORA modern anti-tarnish necklaces, rings, bracelets, and earrings on silk"
          className="absolute inset-0 w-full h-full"
          imgClassName="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#241B13]/82 via-[#241B13]/50 to-transparent" />

        <div className="relative max-w-[1320px] mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center">
          <div className="max-w-xl text-[#FFFDF8] space-y-6">
            <p className="text-[12px] tracking-[0.22em] uppercase text-[#E8D2A1]">
              Everyday Elegance. Lasting Shine.
            </p>
            <h1 className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-medium leading-[1.06] text-balance">
              Discover Everyday Elegance with JANORA
            </h1>
            <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#F5EFE6]/92 max-w-md">
              Beautifully designed anti-tarnish jewellery to make every moment shine.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop', category: 'all' })}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#FFFDF8] text-[#34291F] text-[13px] font-medium tracking-[0.08em] uppercase hover:bg-[#C6A15B] hover:text-[#FFFDF8] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>SHOP NOW</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop', category: 'all' })}
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#FFFDF8]/75 text-[#FFFDF8] text-[13px] font-medium tracking-[0.08em] uppercase hover:bg-[#FFFDF8]/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>EXPLORE COLLECTION</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category (4 core categories only) */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-2">
              The Four Pillars
            </p>
            <h2 className="font-display text-[32px] lg:text-[40px] font-medium text-[#34291F] leading-tight">
              Shop by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop', category: 'all' })}
            className="inline-flex items-center gap-2 text-[13px] tracking-[0.04em] text-[#34291F] border-b border-[#34291F]/40 pb-0.5 hover:border-[#C6A15B] hover:text-[#A6823F] transition-colors self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            <span>View all {products.length} pieces</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate({ page: 'shop', category: cat.slug })}
              className="group text-left flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] cursor-pointer"
            >
              <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#EDE3D5] mb-4">
                <StudioPhoto
                  src={cat.imageUrl}
                  alt={`JANORA ${cat.name}`}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  fallbackLabel={cat.name}
                />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[24px] font-medium text-[#34291F] group-hover:text-[#A6823F] transition-colors">
                  {cat.name}
                </h3>
                <ArrowRight className="w-4 h-4 text-[#7A6B5D] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#A6823F]" />
              </div>
              <p className="text-[13px] text-[#7A6B5D] mt-1 leading-relaxed">{cat.tagline}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Bestselling / New Arrivals / Trending Tabs */}
      <section className="bg-[#F9F5EE] border-y border-[#E6DDD0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-2">
                Curated Edit · ₹350 – ₹999
              </p>
              <h2 className="font-display text-[32px] lg:text-[40px] font-medium text-[#34291F] leading-tight">
                {activeTab === 'bestsellers'
                  ? 'Bestselling Products'
                  : activeTab === 'new'
                  ? 'New Arrivals'
                  : 'Trending Jewellery'}
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#EDE3D5]/80 self-start">
              {[
                { key: 'bestsellers' as const, label: 'Bestsellers' },
                { key: 'new' as const, label: 'New Arrivals' },
                { key: 'trending' as const, label: 'Trending' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 text-[12px] font-medium tracking-[0.04em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.key
                      ? 'bg-[#FFFFFF] text-[#34291F] shadow-sm'
                      : 'text-[#5A4B3E] hover:text-[#34291F]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
            {tabProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistIds.has(product.id)}
                onSelect={(slug) => onNavigate({ page: 'product', slug })}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured JANORA Collection & Why Choose JANORA? */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch mb-16">
          <div className="lg:col-span-6 grid grid-cols-2 gap-3 min-h-[380px]">
            <StudioPhoto
              src={MEDIA.collectionFlatlay}
              alt="JANORA signature linen flatlay collection"
              className="col-span-2 aspect-[16/10]"
              imgClassName="w-full h-full object-cover"
              fallbackLabel="JANORA Collection"
            />
            <StudioPhoto
              src={MEDIA.bangleStack}
              alt="Stacked gold bangles and baroque pearl ring"
              className="aspect-square"
              imgClassName="w-full h-full object-cover"
              fallbackLabel="Bracelet Stack"
            />
            <StudioPhoto
              src={MEDIA.heartCombo}
              alt="Open heart snake-chain necklace and butterfly ring"
              className="aspect-square"
              imgClassName="w-full h-full object-cover"
              fallbackLabel="Necklace & Ring Edit"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-4">
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F]">
              Featured JANORA Collection
            </p>
            <h2 className="font-display text-[32px] lg:text-[42px] font-medium text-[#34291F] leading-[1.12] text-balance">
              Why Choose JANORA?
            </h2>
            <p className="text-[15px] leading-relaxed text-[#5A4B3E] max-w-lg">
              Every silhouette is photographed directly from our actual anti-tarnish collection
              and priced honestly between ₹350 and ₹999 for effortless everyday luxury across India.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-5 gap-x-6 pt-3 border-t border-[#E6DDD0]">
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">Real Photos</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Actual catalogue imagery</p>
              </div>
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">Anti-Tarnish</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Protective everyday finish</p>
              </div>
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">₹350 – ₹999</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Honest everyday pricing</p>
              </div>
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">Official UPI QR</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Direct Paytm verification</p>
              </div>
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">All-India Delivery</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Free above ₹{settings.freeShippingThreshold.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="font-display text-[20px] font-medium text-[#34291F]">Dedicated Care</p>
                <p className="text-[12px] text-[#7A6B5D] mt-0.5">Friendly owner support</p>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop', category: 'all' })}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore Featured Edit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Exclusive / Featured row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
          {exclusive.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.has(product.id)}
              onSelect={(slug) => onNavigate({ page: 'product', slug })}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </section>

      {/* 5. Customer Testimonials */}
      <section className="bg-[#F6F0E6] border-y border-[#E6DDD0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-20">
          <div className="mb-10 text-center max-w-xl mx-auto">
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-2">
              Customer Testimonials
            </p>
            <h2 className="font-display text-[32px] lg:text-[40px] font-medium text-[#34291F]">
              Worn &amp; Loved Across India
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {shownReviews.map((review) => (
              <article
                key={review.id}
                className="bg-[#FFFDF8] border border-[#E6DDD0] p-7 flex flex-col"
              >
                <div className="flex items-center gap-0.5 text-[#C6A15B] mb-4" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className="w-3.5 h-3.5"
                      fill={idx < review.rating ? '#C6A15B' : 'none'}
                      stroke="#C6A15B"
                    />
                  ))}
                </div>
                <h3 className="font-display text-[22px] font-medium text-[#34291F] leading-snug mb-2">
                  {review.title}
                </h3>
                <p className="text-[14px] leading-relaxed text-[#5A4B3E] mb-6 flex-1">
                  &ldquo;{review.comment}&rdquo;
                </p>
                <div className="pt-4 border-t border-[#EDE3D5] text-[12px]">
                  <p className="font-medium text-[#34291F]">{review.customerName}</p>
                  <p className="text-[#7A6B5D] mt-0.5">{review.productName}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Instagram-Style Gallery (Real JANORA Photos) & Newsletter */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 pt-20 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-1">
              Styled Moments
            </p>
            <a
              href={`https://www.instagram.com/${settings.instagramHandle.replace(/^@/, '')}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-display text-[30px] lg:text-[36px] font-medium text-[#34291F] hover:text-[#A6823F] transition-colors inline-block"
            >
              {settings.instagramHandle}
            </a>
          </div>
          <a
            href={`https://www.instagram.com/${settings.instagramHandle.replace(/^@/, '')}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] text-[#A6823F] border-b border-[#C6A15B] pb-0.5 hover:text-[#34291F] hover:border-[#34291F] transition-colors self-start sm:self-end"
          >
            Follow on Instagram
          </a>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { src: MEDIA.hero, alt: 'JANORA silk flatlay showcase', cat: 'all' as const },
            { src: MEDIA.necklaces, alt: 'Layered puffy heart necklace', cat: 'necklaces' as const },
            { src: MEDIA.butterflyHand, alt: 'Sculpted butterfly band ring worn on hand', cat: 'rings' as const },
            { src: MEDIA.bangleStack, alt: 'Stacked gold bangles and pearl ring', cat: 'bracelets' as const },
            { src: MEDIA.heartCombo, alt: 'Open heart necklace and butterfly ring', cat: 'necklaces' as const },
            { src: MEDIA.earrings, alt: 'JANORA luminous pearl hoop earrings', cat: 'earrings' as const },
          ].map((tile, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onNavigate({ page: 'shop', category: tile.cat })}
              className="group aspect-square overflow-hidden bg-[#EDE3D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] cursor-pointer"
            >
              <StudioPhoto
                src={tile.src}
                alt={tile.alt}
                className="w-full h-full"
                imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </button>
          ))}
        </div>

        {/* Newsletter Subscription */}
        <div className="mt-20 py-14 px-6 sm:px-10 bg-[#EDE3D5]/55 border border-[#E6DDD0] text-center">
          <p className="text-[12px] tracking-[0.18em] uppercase text-[#A6823F] mb-2">
            The JANORA Journal
          </p>
          <h2 className="font-display text-[30px] lg:text-[36px] font-medium text-[#34291F] mb-3">
            Be the first to discover new releases.
          </h2>
          <p className="text-[14px] text-[#5A4B3E] max-w-md mx-auto mb-7">
            Subscribe for private previews, restock alerts, and seasonal privileges across India.
          </p>
          <form
            onSubmit={handleNewsletter}
            className="max-w-md mx-auto flex flex-col sm:flex-row gap-3"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address"
              className="flex-1 bg-[#FFFFFF] border border-[#D8CBB8] px-4 py-3 text-[13px] text-[#34291F] placeholder:text-[#7A6B5D] focus:outline-none focus:border-[#C6A15B]"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Subscribe
            </button>
          </form>
          {newsletterNote && (
            <p className={`mt-3 text-[12px] ${newsletterNote.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
              {newsletterNote.text}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
