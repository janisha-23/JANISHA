import { Heart, Plus } from 'lucide-react';
import type { Product } from '../types';
import { categoryLabel, formatINR } from '../utils/format';
import { JewelleryVisual } from './JewelleryArt';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onSelect: (slug: string) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (productId: string) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onSelect,
  onToggleWishlist,
  onAddToCart,
}: ProductCardProps) {
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#EAE1D5] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-16px_rgba(52,41,31,0.16)]">
      <div className="relative aspect-[4/4.2] overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] focus-visible:ring-inset cursor-pointer"
          aria-label={`View ${product.name}`}
        >
          <JewelleryVisual
            illustrationKey={product.illustrationKey}
            customImageUrl={product.customImageUrl}
            alt={product.name}
            className="w-full h-full"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 h-9 w-9 flex items-center justify-center bg-[#FFFFFF]/90 text-[#34291F] transition-colors hover:bg-[#FFFFFF] hover:text-[#C6A15B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] cursor-pointer"
        >
          <Heart
            className="w-4 h-4"
            strokeWidth={1.6}
            fill={isWishlisted ? '#C6A15B' : 'none'}
            stroke={isWishlisted ? '#C6A15B' : 'currentColor'}
          />
        </button>

        {outOfStock ? (
          <span className="absolute bottom-3 left-3 text-[11px] tracking-[0.06em] text-[#34291F] bg-[#FFFFFF]/90 px-2.5 py-1">
            Out of stock
          </span>
        ) : product.isExclusive ? (
          <span className="absolute bottom-3 left-3 text-[11px] tracking-[0.06em] text-[#34291F] bg-[#FFFFFF]/90 px-2.5 py-1">
            Exclusive Edit
          </span>
        ) : null}
      </div>

      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="text-[11px] tracking-[0.08em] text-[#7A6B5D] mb-1.5 flex items-center gap-1.5">
          <span>{categoryLabel(product.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.subcategory}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
        >
          <h3 className="font-sans text-[15px] font-medium text-[#34291F] leading-snug group-hover:text-[#A6823F] transition-colors">
            {product.name}
          </h3>
        </button>

        <div className="mt-auto pt-4 flex items-end justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold text-[#34291F] tabular-nums">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-[12px] text-[#7A6B5D] line-through tabular-nums">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium tracking-[0.03em] text-[#34291F] border border-[#D8CBB8] transition-colors hover:bg-[#34291F] hover:text-[#FFFDF8] hover:border-[#34291F] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
