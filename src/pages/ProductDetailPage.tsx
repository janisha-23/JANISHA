import { Check, Heart, Minus, Plus, Star, Truck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Product, Review } from '../types';
import { MEDIA, categoryLabel, formatDate, formatINR } from '../utils/format';
import type { RoutePath } from '../components/Header';
import { JewelleryVisual, StudioPhoto } from '../components/JewelleryArt';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  reviews: Review[];
  isWishlisted: boolean;
  wishlistIds: Set<string>;
  onNavigate: (next: RoutePath) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (productId: string, quantity: number) => void;
  onBuyNow: (productId: string, quantity: number) => void;
}

export function ProductDetailPage({
  product,
  allProducts,
  reviews,
  isWishlisted,
  wishlistIds,
  onNavigate,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
}: ProductDetailPageProps) {
  const [qty, setQty] = useState(1);
  const [activeSlide, setActiveSlide] = useState(0);
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<{
    ok: boolean;
    message: string;
    region?: string;
    estimatedDelivery?: string;
  } | null>(null);

  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revFeedback, setRevFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const categoryPhoto =
    product.category === 'necklaces'
      ? MEDIA.necklaces
      : product.category === 'rings'
      ? MEDIA.rings
      : product.category === 'bracelets'
      ? MEDIA.bracelets
      : MEDIA.earrings;

  const realSlides: Array<{ type: 'piece' | 'photo'; src?: string; label: string }> =
    product.galleryImageUrls && product.galleryImageUrls.length > 0
      ? product.galleryImageUrls.map((url, idx) => ({
          type: 'photo' as const,
          src: url,
          label: idx === 0 ? 'Product View' : idx === 1 ? 'Styled Look' : `Gallery ${idx + 1}`,
        }))
      : [
          { type: 'piece' as const, label: 'Product View' },
          { type: 'photo' as const, src: categoryPhoto, label: 'Collection' },
        ];
  const slides = realSlides.slice(0, 4);

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const related = allProducts
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  const checkPincode = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      setPincodeResult({ ok: false, message: 'Enter a valid 6-digit Indian pincode.' });
      return;
    }
    try {
      const resp = await fetch(`/api/shipping/pincode/${cleaned}`);
      const data = (await resp.json()) as {
        serviceable?: boolean;
        region?: string;
        estimatedDelivery?: string;
        error?: string;
      };
      if (!resp.ok || !data.serviceable) {
        setPincodeResult({ ok: false, message: data.error || 'Pincode not serviceable.' });
        return;
      }
      setPincodeResult({
        ok: true,
        region: data.region,
        estimatedDelivery: data.estimatedDelivery,
        message: `Delivery available to ${data.region} · UPI QR & Cash on Delivery available.`,
      });
    } catch {
      setPincodeResult({ ok: false, message: 'Unable to check pincode right now.' });
    }
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    setRevFeedback(null);
    try {
      const resp = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          customerName: revName,
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      if (!resp.ok) {
        setRevFeedback({ ok: false, text: data.error || 'Could not submit review.' });
        return;
      }
      setRevFeedback({ ok: true, text: data.message || 'Review submitted for approval.' });
      setRevName('');
      setRevTitle('');
      setRevComment('');
      setRevRating(5);
    } catch {
      setRevFeedback({ ok: false, text: 'Connection error. Please try again.' });
    }
  };

  const currentSlide = slides[activeSlide] || slides[0];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14 animate-fade-in">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-[12px] text-[#7A6B5D] mb-8 flex items-center gap-2 flex-wrap">
        <button type="button" onClick={() => onNavigate({ page: 'home' })} className="hover:text-[#34291F] cursor-pointer">
          Home
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop', category: product.category })}
          className="hover:text-[#34291F] cursor-pointer"
        >
          {categoryLabel(product.category)}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#34291F]">{product.name}</span>
      </nav>

      {/* Main Split: Gallery Left + Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-28">
          <div className="aspect-[4/4] w-full border border-[#EAE1D5] overflow-hidden bg-[#F9F5EE]">
            {currentSlide.type === 'piece' ? (
              <JewelleryVisual
                illustrationKey={product.illustrationKey}
                customImageUrl={product.customImageUrl}
                alt={product.name}
                className="w-full h-full"
              />
            ) : (
              <StudioPhoto
                src={currentSlide.src || categoryPhoto}
                alt={`${product.name} - ${currentSlide.label}`}
                className="w-full h-full"
                imgClassName="w-full h-full object-cover"
              />
            )}
          </div>
          {!product.customImageUrl && currentSlide.type === 'piece' && (
            <p className="text-[11px] text-[#7A6B5D] tracking-[0.02em]">
              Add a product photograph anytime in the Admin Portal.
            </p>
          )}

          <div className="grid grid-cols-3 gap-3">
            {slides.map((slide, idx) => (
              <button
                key={slide.label}
                type="button"
                onClick={() => setActiveSlide(idx)}
                className={`border text-left overflow-hidden transition-colors cursor-pointer ${
                  activeSlide === idx ? 'border-[#C6A15B]' : 'border-[#EAE1D5] hover:border-[#D8CBB8]'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden">
                  {slide.type === 'piece' ? (
                    <JewelleryVisual
                      illustrationKey={product.illustrationKey}
                      customImageUrl={product.customImageUrl}
                      alt={slide.label}
                      className="w-full h-full"
                    />
                  ) : (
                    <StudioPhoto
                      src={slide.src || categoryPhoto}
                      alt={slide.label}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                    />
                  )}
                </div>
                <span className="block px-2.5 py-1.5 text-[11px] text-[#5A4B3E] bg-[#FFFFFF] truncate">
                  {slide.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
          <div className="border-b border-[#E6DDD0] pb-6 space-y-3">
            <div className="text-[12px] tracking-[0.12em] uppercase text-[#7A6B5D] flex items-center gap-2">
              <span>{categoryLabel(product.category)}</span>
              <span aria-hidden="true">·</span>
              <span>{product.subcategory}</span>
            </div>
            <h1 className="font-display text-[36px] lg:text-[42px] font-medium text-[#34291F] leading-[1.1]">
              {product.name}
            </h1>
            <p className="text-[14px] text-[#5A4B3E]">{product.shortNote}</p>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-baseline gap-3">
                <span className="text-[24px] font-semibold text-[#34291F] tabular-nums">
                  {formatINR(product.price)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-[15px] text-[#7A6B5D] line-through tabular-nums">
                    {formatINR(product.compareAtPrice)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[13px] text-[#5A4B3E]">
                <Star className="w-3.5 h-3.5 text-[#C6A15B]" fill="#C6A15B" />
                <span className="tabular-nums font-medium">{product.rating.toFixed(1)}</span>
                <span className="text-[#7A6B5D]">({productReviews.length || product.reviewCount})</span>
              </div>
            </div>
            <p className="text-[12px] text-[#7A6B5D]">Inclusive of all taxes · SKU {product.sku}</p>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#5A4B3E]">Availability</span>
              <span className={product.stock > 0 ? 'text-[#34291F] font-medium' : 'text-[#9F3A26] font-medium'}>
                {product.stock > 10
                  ? 'In stock · Ready to dispatch'
                  : product.stock > 0
                  ? `Only ${product.stock} left in stock`
                  : 'Currently out of stock'}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-stretch gap-3">
                <div className="inline-flex items-center border border-[#D8CBB8] bg-[#FFFFFF]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="px-3.5 py-3 text-[#34291F] hover:bg-[#F6F0E6] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center text-[14px] font-medium tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    aria-label="Increase quantity"
                    className="px-3.5 py-3 text-[#34291F] hover:bg-[#F6F0E6] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => onAddToCart(product.id, qty)}
                  className="flex-1 px-6 py-3.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.06em] hover:bg-[#C6A15B] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {product.stock > 0 ? `Add to Cart · ${formatINR(product.price * qty)}` : 'Out of Stock'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="px-4 border border-[#D8CBB8] bg-[#FFFFFF] text-[#34291F] hover:border-[#C6A15B] hover:text-[#C6A15B] transition-colors cursor-pointer"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={isWishlisted ? '#C6A15B' : 'none'}
                    stroke={isWishlisted ? '#C6A15B' : 'currentColor'}
                  />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => onBuyNow(product.id, qty)}
                className="w-full py-3.5 border border-[#C6A15B] bg-[#FFFDF8] text-[#34291F] text-[13px] font-medium tracking-[0.06em] hover:bg-[#C6A15B] hover:text-[#FFFDF8] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Buy Now — UPI QR or Cash on Delivery
              </button>
            </div>
          </div>

          {/* Pincode Checker */}
          <div className="p-5 bg-[#F9F5EE] border border-[#E6DDD0] space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#34291F]">
              <Truck className="w-4 h-4 text-[#A6823F]" />
              <span>Check All-India Delivery</span>
            </div>
            <form onSubmit={checkPincode} className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit pincode"
                className="flex-1 bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] text-[#34291F] placeholder:text-[#7A6B5D] focus:outline-none focus:border-[#C6A15B] tabular-nums"
              />
              <button
                type="submit"
                className="px-4 py-2 border border-[#34291F] text-[#34291F] text-[12px] font-medium hover:bg-[#34291F] hover:text-[#FFFDF8] transition-colors whitespace-nowrap cursor-pointer"
              >
                Check
              </button>
            </form>
            {pincodeResult && (
              <div className={`text-[12px] ${pincodeResult.ok ? 'text-[#34291F]' : 'text-[#9F3A26]'}`}>
                <p className="flex items-center gap-1.5">
                  {pincodeResult.ok && <Check className="w-3.5 h-3.5 text-[#A6823F]" />}
                  <span>{pincodeResult.message}</span>
                </p>
                {pincodeResult.estimatedDelivery && (
                  <p className="text-[#7A6B5D] mt-0.5 pl-5">
                    Estimated transit: {pincodeResult.estimatedDelivery}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="border-t border-[#E6DDD0] pt-6 space-y-5 text-[14px] text-[#5A4B3E]">
            <div>
              <h2 className="text-[12px] tracking-[0.14em] uppercase text-[#34291F] font-medium mb-2">
                About this Piece
              </h2>
              <p className="leading-relaxed">{product.description}</p>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EDE3D5] text-[13px]">
              <div>
                <dt className="text-[#7A6B5D]">Finish</dt>
                <dd className="text-[#34291F] font-medium mt-0.5">{product.finish}</dd>
              </div>
              <div>
                <dt className="text-[#7A6B5D]">Dimensions</dt>
                <dd className="text-[#34291F] font-medium mt-0.5">{product.dimensions}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[#7A6B5D]">Care Note</dt>
                <dd className="text-[#34291F] mt-0.5 leading-relaxed">{product.careNote}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-14 border-t border-[#E6DDD0] grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-[32px] font-medium text-[#34291F]">
            Customer Reviews
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-[14px] text-[#7A6B5D] bg-[#F9F5EE] border border-[#EDE3D5] p-6">
              Be the first to share your thoughts on the {product.name}.
            </p>
          ) : (
            <div className="space-y-5">
              {productReviews.map((r) => (
                <article key={r.id} className="border-b border-[#EDE3D5] pb-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-3.5 h-3.5"
                          fill={i < r.rating ? '#C6A15B' : 'none'}
                          stroke="#C6A15B"
                        />
                      ))}
                    </div>
                    <span className="text-[12px] text-[#7A6B5D]">{formatDate(r.createdAt)}</span>
                  </div>
                  <h3 className="font-medium text-[15px] text-[#34291F]">{r.title}</h3>
                  <p className="text-[14px] text-[#5A4B3E] mt-1 leading-relaxed">{r.comment}</p>
                  <p className="text-[12px] text-[#7A6B5D] mt-2">{r.customerName}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={submitReview} className="p-6 sm:p-7 bg-[#F9F5EE] border border-[#E6DDD0] space-y-4">
            <h3 className="font-display text-[24px] font-medium text-[#34291F]">
              Write a Review
            </h3>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Your Name</label>
              <input
                type="text"
                required
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="e.g. Priya Verma · Pune"
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Rating</label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRevRating(num)}
                    aria-label={`${num} stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className="w-5 h-5"
                      fill={num <= revRating ? '#C6A15B' : 'none'}
                      stroke="#C6A15B"
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Headline</label>
              <input
                type="text"
                required
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Brief summary"
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Your Experience</label>
              <textarea
                rows={3}
                required
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share how you style this piece..."
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
            >
              Submit Review
            </button>
            {revFeedback && (
              <p className={`text-[12px] ${revFeedback.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                {revFeedback.text}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#E6DDD0]">
          <h2 className="font-display text-[32px] font-medium text-[#34291F] mb-8">
            You May Also Like
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.has(p.id)}
                onSelect={(slug) => onNavigate({ page: 'product', slug })}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={(pid) => onAddToCart(pid, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
