import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, CategorySlug, Product } from '../types';
import type { RoutePath } from '../components/Header';
import { ProductCard } from '../components/ProductCard';

interface CatalogPageProps {
  selectedCategory: 'all' | CategorySlug;
  categories: Category[];
  products: Product[];
  initialSearch: string;
  wishlistIds: Set<string>;
  onNavigate: (next: RoutePath) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (productId: string) => void;
  onClearSearch: () => void;
}

export function CatalogPage({
  selectedCategory,
  categories,
  products,
  initialSearch,
  wishlistIds,
  onNavigate,
  onToggleWishlist,
  onAddToCart,
  onClearSearch,
}: CatalogPageProps) {
  const [search, setSearch] = useState(initialSearch);
  const [subcategory, setSubcategory] = useState<string>('All');
  const [maxPrice, setMaxPrice] = useState<number>(1200);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'newest'>('popular');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  const availableSubcategories = useMemo(() => {
    if (activeCategoryObj) {
      return ['All', ...activeCategoryObj.subcategories];
    }
    return ['All'];
  }, [activeCategoryObj]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (subcategory !== 'All' && p.subcategory !== subcategory) return false;
      if (p.price > maxPrice) return false;
      if (onlyAvailable && p.stock <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.subcategory} ${p.shortNote} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    } else {
      list = [...list].sort(
        (a, b) => Number(b.isBestseller) * 2 + b.rating - (Number(a.isBestseller) * 2 + a.rating)
      );
    }
    return list;
  }, [products, selectedCategory, subcategory, maxPrice, onlyAvailable, search, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setSubcategory('All');
    setMaxPrice(1200);
    setOnlyAvailable(false);
    setSortBy('popular');
    onClearSearch();
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16 animate-fade-in">
      {/* Page header */}
      <div className="border-b border-[#E6DDD0] pb-8 mb-8">
        <div className="text-[12px] text-[#7A6B5D] mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="hover:text-[#34291F] cursor-pointer"
          >
            Home
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#34291F]">
            {activeCategoryObj ? activeCategoryObj.name : 'Shop All'}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-[38px] lg:text-[48px] font-medium text-[#34291F] leading-tight">
              {activeCategoryObj ? activeCategoryObj.name : 'All Jewellery'}
            </h1>
            <p className="text-[15px] text-[#5A4B3E] mt-2 leading-relaxed">
              {activeCategoryObj
                ? activeCategoryObj.description
                : 'Explore our complete collection of modern anti-tarnish necklaces, rings, bracelets, and earrings.'}
            </p>
          </div>
          <p className="text-[13px] text-[#7A6B5D] tabular-nums whitespace-nowrap">
            {filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
          </p>
        </div>

        {/* Category switcher buttons */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSubcategory('All');
              onNavigate({ page: 'shop', category: 'all' });
            }}
            className={`px-4 py-2 text-[12px] font-medium tracking-[0.04em] transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[#34291F] text-[#FFFDF8]'
                : 'bg-[#F6F0E6] text-[#5A4B3E] hover:bg-[#EDE3D5] hover:text-[#34291F]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSubcategory('All');
                onNavigate({ page: 'shop', category: cat.slug });
              }}
              className={`px-4 py-2 text-[12px] font-medium tracking-[0.04em] transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat.slug
                  ? 'bg-[#34291F] text-[#FFFDF8]'
                  : 'bg-[#F6F0E6] text-[#5A4B3E] hover:bg-[#EDE3D5] hover:text-[#34291F]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & sort bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#EDE3D5]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-[#7A6B5D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name or style..."
              className="w-full bg-[#FFFFFF] border border-[#D8CBB8] pl-9 pr-8 py-2 text-[13px] text-[#34291F] placeholder:text-[#7A6B5D] focus:outline-none focus:border-[#C6A15B]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  onClearSearch();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A6B5D] hover:text-[#34291F] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {availableSubcategories.length > 1 && (
            <select
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              aria-label="Filter by subcategory"
              className="bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] text-[#34291F] focus:outline-none focus:border-[#C6A15B]"
            >
              {availableSubcategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub === 'All' ? 'All Styles' : sub}
                </option>
              ))}
            </select>
          )}

          <label className="inline-flex items-center gap-2 text-[12px] text-[#5A4B3E] px-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#7A6B5D]" />
            <span className="whitespace-nowrap tabular-nums">Max ₹{maxPrice.toLocaleString('en-IN')}</span>
            <input
              type="range"
              min={350}
              max={1200}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-24 accent-[#C6A15B]"
            />
          </label>

          <label className="inline-flex items-center gap-2 text-[12px] text-[#5A4B3E] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-[#C6A15B]"
            />
            <span>In stock only</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          {(search || subcategory !== 'All' || maxPrice < 1200 || onlyAvailable) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[12px] text-[#A6823F] hover:underline whitespace-nowrap cursor-pointer"
            >
              Reset filters
            </button>
          )}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="bg-[#FFFFFF] border border-[#D8CBB8] px-3 py-2 text-[13px] text-[#34291F] focus:outline-none focus:border-[#C6A15B]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center bg-[#F9F5EE] border border-[#EDE3D5]">
          <p className="font-display text-[28px] text-[#34291F] mb-2">
            No matching pieces found
          </p>
          <p className="text-[14px] text-[#7A6B5D] mb-6">
            Try widening your price range or clearing your search query.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium hover:bg-[#C6A15B] transition-colors cursor-pointer"
          >
            View All Jewellery
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-7">
          {filtered.map((product) => (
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
      )}
    </div>
  );
}
