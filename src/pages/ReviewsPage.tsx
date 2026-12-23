import { Star } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Product, Review } from '../types';
import { formatDate } from '../utils/format';
import type { RoutePath } from '../components/Header';

interface ReviewsPageProps {
  products: Product[];
  reviews: Review[];
  onNavigate: (next: RoutePath) => void;
}

export function ReviewsPage({ products, reviews, onNavigate }: ReviewsPageProps) {
  const [ratingFilter, setRatingFilter] = useState<'all' | 5 | 4>('all');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (ratingFilter === 'all') return true;
      return r.rating >= ratingFilter;
    });
  }, [reviews, ratingFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, customerName, rating, title, comment }),
      });
      const data = (await resp.json()) as { message?: string; error?: string };
      if (!resp.ok) {
        setFeedback({ ok: false, text: data.error || 'Could not submit your review.' });
        return;
      }
      setFeedback({ ok: true, text: data.message || 'Review submitted for approval.' });
      setCustomerName('');
      setTitle('');
      setComment('');
      setRating(5);
    } catch {
      setFeedback({ ok: false, text: 'Connection error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 animate-fade-in">
      <div className="border-b border-[#E6DDD0] pb-8 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#A6823F] mb-2">
            Client Notes
          </p>
          <h1 className="font-display text-[40px] lg:text-[48px] font-medium text-[#34291F] leading-tight">
            Customer Reviews
          </h1>
          <p className="text-[14px] text-[#5A4B3E] mt-2">
            Verified impressions shared by JANORA shoppers across India.
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div>
            <p className="font-mono-tabular text-[32px] font-medium text-[#34291F] leading-none">
              {avgRating.toFixed(1)}
            </p>
            <div className="flex items-center gap-0.5 mt-1.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5" fill="#C6A15B" stroke="#C6A15B" />
              ))}
            </div>
            <p className="text-[12px] text-[#7A6B5D] mt-1 tabular-nums">
              {reviews.length} published reviews
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EDE3D5]/70">
            {[
              { key: 'all' as const, label: 'All Ratings' },
              { key: 5 as const, label: '5 Stars' },
              { key: 4 as const, label: '4+ Stars' },
            ].map((item) => (
              <button
                key={String(item.key)}
                type="button"
                onClick={() => setRatingFilter(item.key)}
                className={`px-4 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  ratingFilter === item.key ? 'bg-[#FFFFFF] text-[#34291F]' : 'text-[#5A4B3E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 bg-[#F9F5EE] border border-[#EDE3D5] text-center text-[14px] text-[#7A6B5D]">
              No reviews match this filter yet.
            </div>
          ) : (
            <div className="space-y-5">
              {filtered.map((rev) => {
                const prod = products.find((p) => p.id === rev.productId);
                return (
                  <article key={rev.id} className="bg-[#FFFFFF] border border-[#E6DDD0] p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className="w-3.5 h-3.5"
                            fill={i < rev.rating ? '#C6A15B' : 'none'}
                            stroke="#C6A15B"
                          />
                        ))}
                      </div>
                      <span className="text-[12px] text-[#7A6B5D]">{formatDate(rev.createdAt)}</span>
                    </div>
                    <h2 className="font-display text-[23px] font-medium text-[#34291F] leading-snug">
                      {rev.title}
                    </h2>
                    <p className="text-[14px] leading-relaxed text-[#5A4B3E]">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div className="pt-3 border-t border-[#EDE3D5] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-medium text-[#34291F]">{rev.customerName}</span>
                      {prod ? (
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'product', slug: prod.slug })}
                          className="text-[#A6823F] hover:underline cursor-pointer"
                        >
                          {rev.productName}
                        </button>
                      ) : (
                        <span className="text-[#7A6B5D]">{rev.productName}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <aside className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="bg-[#F9F5EE] border border-[#E6DDD0] p-7 space-y-4 lg:sticky lg:top-28">
            <h2 className="font-display text-[26px] font-medium text-[#34291F]">
              Share Your Experience
            </h2>
            <p className="text-[13px] text-[#7A6B5D]">
              Submitted reviews appear after moderation in the Admin Dashboard.
            </p>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Jewellery Piece</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                required
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Your Name &amp; City</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Neha Kulkarni · Pune"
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
                    onClick={() => setRating(num)}
                    aria-label={`${num} stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className="w-5 h-5"
                      fill={num <= rating ? '#C6A15B' : 'none'}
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
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[#5A4B3E] mb-1">Review</label>
              <textarea
                rows={4}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
            {feedback && (
              <p className={`text-[12px] ${feedback.ok ? 'text-[#5A4B3E]' : 'text-[#9F3A26]'}`}>
                {feedback.text}
              </p>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}
