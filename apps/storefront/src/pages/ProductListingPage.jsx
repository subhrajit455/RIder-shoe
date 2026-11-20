import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { Filter, X, ChevronDown, Check, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { Button, Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Curated & Featured' },
  { value: 'bestsellers', label: 'Best Sellers Atelier' },
  { value: 'newest', label: 'New Arrivals' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
];

const LUXURY_COLOR_PALETTE = {
  'pristine ivory': '#FDFBF7',
  'ivory': '#FDFBF7',
  'pearl white': '#F8F9FA',
  'white': '#FFFFFF',
  'midnight navy': '#001244',
  'navy': '#001244',
  'navy blue': '#0A192F',
  'regal crimson': '#9E1B32',
  'crimson': '#9E1B32',
  'ruby wine': '#722F37',
  'ruby red': '#9B111E',
  'red': '#B22222',
  'emerald green': '#0B6623',
  'emerald': '#0B6623',
  'bottle green': '#004225',
  'sage green': '#9CAF88',
  'olive green': '#556B2F',
  'mint': '#98FF98',
  'royal blue': '#1B365D',
  'peacock blue': '#005F73',
  'sky blue': '#87CEEB',
  'powder blue': '#B0E0E6',
  'dusty rose': '#DCAE96',
  'blush pink': '#FFD1DC',
  'rose': '#FFC0CB',
  'magenta': '#CA1F7B',
  'fuchsia': '#C154C1',
  'peach blossom': '#FFE5B4',
  'peach': '#FFE5B4',
  'saffron orange': '#FF9933',
  'rust orange': '#C05638',
  'terracotta': '#C05638',
  'amber gold': '#FFBF00',
  'antique gold': '#CFB53B',
  'zari gold': '#D4AF37',
  'mustard yellow': '#E1AD01',
  'yellow': '#F4D03F',
  'classic saddle tan': '#8B4513',
  'tan': '#8B4513',
  'beige': '#F5F5DC',
  'taupe': '#B38B6D',
  'champagne': '#F7E7CE',
  'charcoal grey': '#36454F',
  'slate grey': '#708090',
  'black': '#1A1816',
  'obsidian black': '#0B0B0C',
  'raw silk': '#E8DCC4',
  'plum': '#8E4585',
  'lavender': '#E6E6FA',
  'lilac': '#C8A2C8',
};

function getSwatchHex(colorObjOrName) {
  if (typeof colorObjOrName === 'object' && colorObjOrName?.hex) {
    return colorObjOrName.hex;
  }
  const name = (typeof colorObjOrName === 'object' ? colorObjOrName?.name : colorObjOrName) || '';
  const clean = name.toLowerCase().trim();
  return LUXURY_COLOR_PALETTE[clean] || '#71717A';
}

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'FREE_SIZE'];

export function ProductListingPage() {
  const { slug: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // State
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);

  // Available facet filters from backend
  const [filterMeta, setFilterMeta] = useState({
    categories: [],
    colors: [],
    sizes: STANDARD_SIZES,
    fabrics: [],
    occasions: [],
    priceRange: { min: 0, max: 10000000 },
  });

  // Current applied filters from searchParams
  const currentCategory = categorySlug || searchParams.get('category') || '';
  const currentAudience = searchParams.get('audience') || '';
  const currentSubcategory = searchParams.get('subcategory') || '';
  const currentColor = searchParams.get('color') || '';
  const currentSize = searchParams.get('size') || '';
  const currentFabric = searchParams.get('fabric') || '';
  const currentOccasion = searchParams.get('occasion') || '';
  const currentMinPrice = searchParams.get('minPrice') || '';
  const currentMaxPrice = searchParams.get('maxPrice') || '';
  const currentInStock = searchParams.get('inStock') === 'true';
  const currentSort = searchParams.get('sort') || '';
  const currentLimit = Number(searchParams.get('limit')) || 12;
  const currentQuery = searchParams.get('q') || searchParams.get('search') || '';
  const currentPage = Number(searchParams.get('page')) || 1;

  // Local draft inputs for price
  const [minPriceInput, setMinPriceInput] = useState(currentMinPrice ? Number(currentMinPrice) / 100 : '');
  const [maxPriceInput, setMaxPriceInput] = useState(currentMaxPrice ? Number(currentMaxPrice) / 100 : '');

  // Load facet options
  useEffect(() => {
    async function fetchFilters() {
      try {
        const filterParams = {};
        if (currentCategory) filterParams.category = currentCategory;
        if (currentAudience) filterParams.audience = currentAudience;
        const res = await storefrontService.getFilters(filterParams);
        const data = res?.data || res || {};
        if (data) {
          setFilterMeta((prev) => ({
            ...prev,
            categories: data.categories || prev.categories,
            colors: data.colors || prev.colors,
            sizes: data.sizes?.length ? data.sizes : prev.sizes,
            fabrics: data.fabrics || prev.fabrics,
            occasions: data.occasions || prev.occasions,
            priceRange: data.priceRange || prev.priceRange,
          }));
        }
      } catch {
        // Fallback to static filters
      }
    }
    fetchFilters();
  }, [currentCategory, currentAudience]);

  // Load products based on query params
  useEffect(() => {
    async function fetchProducts() {
      setIsLoading(true);
      try {
        const params = {
          page: currentPage,
          limit: currentLimit,
        };

        if (currentSort) params.sort = currentSort;
        if (currentCategory) params.category = currentCategory;
        if (currentAudience) params.audience = currentAudience;
        if (currentSubcategory) params.subcategory = currentSubcategory;
        if (currentColor) params.color = currentColor;
        if (currentSize) params.size = currentSize;
        if (currentFabric) params.fabric = currentFabric;
        if (currentOccasion) params.occasion = currentOccasion;
        if (currentMinPrice) params.minPrice = currentMinPrice;
        if (currentMaxPrice) params.maxPrice = currentMaxPrice;
        if (currentInStock) params.inStockOnly = true;
        if (currentQuery) params.search = currentQuery;

        const res = await storefrontService.listProducts(params);

        // Normalize response supporting both { success, data: Array, meta } and direct mock shapes
        const items = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : res?.products || res?.data?.products || res?.items || res?.data?.items || [];

        const meta = res?.meta || res?.data?.meta || {};
        const totalCount = typeof meta.total === 'number'
          ? meta.total
          : typeof res?.total === 'number'
          ? res.total
          : items.length;

        const pageNum = typeof meta.page === 'number'
          ? meta.page
          : typeof res?.page === 'number'
          ? res.page
          : currentPage;

        const totalPagesCount = typeof meta.totalPages === 'number'
          ? meta.totalPages
          : Math.ceil(totalCount / currentLimit) || 1;

        setProducts(items);
        setTotal(totalCount);
        setPage(pageNum);
        setTotalPages(totalPagesCount);
      } catch {
        setProducts([]);
        setTotal(0);
      } finally {
        setIsLoading(false);
      }
    }

    fetchProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    currentPage,
    currentSort,
    currentLimit,
    currentCategory,
    currentAudience,
    currentSubcategory,
    currentColor,
    currentSize,
    currentFabric,
    currentOccasion,
    currentMinPrice,
    currentMaxPrice,
    currentInStock,
    currentQuery,
  ]);

  // Update query params helper
  function updateParam(key, value) {
    const next = new window.URLSearchParams(searchParams);
    if (value === null || value === '' || value === false) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    // Reset to page 1 on filter update
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next);
  }

  function handlePriceApply(e) {
    e?.preventDefault();
    const next = new window.URLSearchParams(searchParams);
    if (minPriceInput) {
      next.set('minPrice', String(Number(minPriceInput) * 100)); // convert Rs to Paise
    } else {
      next.delete('minPrice');
    }

    if (maxPriceInput) {
      next.set('maxPrice', String(Number(maxPriceInput) * 100)); // convert Rs to Paise
    } else {
      next.delete('maxPrice');
    }
    next.delete('page');
    setSearchParams(next);
  }

  function clearAllFilters() {
    const next = new window.URLSearchParams();
    if (currentQuery) next.set('q', currentQuery);
    if (currentLimit !== 12) next.set('limit', String(currentLimit));
    setSearchParams(next);
    setMinPriceInput('');
    setMaxPriceInput('');
  }

  const activeFilterCount = [
    Boolean(currentCategory && !categorySlug),
    Boolean(currentSubcategory),
    Boolean(currentColor),
    Boolean(currentSize),
    Boolean(currentFabric),
    Boolean(currentOccasion),
    Boolean(currentMinPrice || currentMaxPrice),
    currentInStock,
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0 || Boolean(currentSort);

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-6 md:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Seo
          title={categorySlug ? `${categorySlug.replace(/-/g, ' ')} Couture Collection` : 'All Garments & Silks'}
          description={`Explore the Younora luxury trousseau edit: authentic Chanderi, Banarasi, and Mulberry silks.`}
          canonicalUrl={categorySlug ? `/category/${categorySlug}` : '/products'}
          breadcrumbs={[
            { name: 'Home', path: '/' },
            { name: 'Collections', path: '/products' },
            ...(categorySlug ? [{ name: categorySlug, path: `/category/${categorySlug}` }] : []),
          ]}
        />
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 mb-4" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#9A6700] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/products" className="hover:text-[#9A6700] transition-colors">
            Couture Catalog
          </Link>
          {categorySlug && (
            <>
              <span>/</span>
              <span className="font-semibold text-[#001244] capitalize">{categorySlug.replace(/-/g, ' ')}</span>
            </>
          )}
          {currentQuery && (
            <>
              <span>/</span>
              <span className="font-semibold text-[#001244]">Search: &ldquo;{currentQuery}&rdquo;</span>
            </>
          )}
        </nav>

        {/* Page Title & Stats */}
        <div className="flex flex-col md:flex-row md:items-end justify-between pb-3 sm:pb-4 border-b border-[#E2E6EE] gap-2.5 sm:gap-4">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl md:text-3xl font-bold text-[#001244] tracking-tight capitalize">
              {categorySlug ? categorySlug.replace(/-/g, ' ') : currentQuery ? `Results for "${currentQuery}"` : 'Haute Couture Collection'}
            </h1>
            <p className="text-[11px] sm:text-xs md:text-sm text-slate-600 mt-0.5 sm:mt-1">
              Showing <span className="font-semibold text-[#001244]">{total > 0 ? (page - 1) * currentLimit + 1 : 0}</span>–
              <span className="font-semibold text-[#001244]">{Math.min(page * currentLimit, total)}</span> of{' '}
              <span className="font-semibold text-[#001244]">{total}</span> authentic handcrafted creations
            </p>
          </div>

          {/* Desktop Right Controls: Items Per Page & Sort */}
          <div className="hidden md:flex items-center space-x-3">
            <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-semibold bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">Show:</span>
              {[12, 24, 48].map((limitVal) => (
                <button
                  key={limitVal}
                  type="button"
                  onClick={() => updateParam('limit', limitVal === 12 ? null : limitVal)}
                  className={`px-2 py-0.5 rounded-xs transition-colors ${
                    currentLimit === limitVal
                      ? 'bg-[#001244] text-[#FFE7A8] font-bold'
                      : 'text-slate-600 hover:text-[#001244]'
                  }`}
                >
                  {limitVal}
                </button>
              ))}
            </div>

            <div className="relative flex items-center bg-white border border-[#CBD5E1] rounded-sm px-3 py-1.5 focus-within:border-[#D4AF37]">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#9A6700] mr-2 shrink-0" />
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mr-1 shrink-0">Sort:</span>
              <select
                value={currentSort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#001244] focus:outline-none cursor-pointer pr-3"
              >
                <option value="">Default / Curated</option>
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Mobile Dual Action Bar: Filters on Left, Sort on Right (Visible only on mobile) */}
        <div className="grid grid-cols-2 gap-2 mt-2.5 md:hidden">
          {/* Filters & Refine Button */}
          <button
            type="button"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="flex items-center justify-center space-x-1.5 py-2 px-3 bg-white border border-[#CBD5E1] rounded-lg text-xs font-semibold text-[#001244] active:bg-slate-50 shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9A6700]" />
            <span>Filters & Refine</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#001244] text-[#FFE7A8] text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Sort Dropdown Button */}
          <div className="relative flex items-center justify-center bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-2 shadow-2xs focus-within:border-[#D4AF37]">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#9A6700] mr-1.5 shrink-0" />
            <select
              value={currentSort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#001244] focus:outline-none cursor-pointer w-full truncate pr-2"
            >
              <option value="">Sort: Curated</option>
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Modern Top Refinement Toolbar: Horizontal Scrollable Chips on Mobile, Wrapped on Desktop */}
        <div className="flex items-center justify-between gap-2 py-2.5 sm:py-3.5 border-b border-[#E2E6EE]">
          {/* Desktop Filter Drawer Trigger (Desktop only) */}
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              className="flex items-center space-x-2 px-3.5 py-1.5 bg-white border border-[#CBD5E1] rounded-full text-xs font-semibold text-[#001244] hover:border-[#D4AF37] shadow-2xs transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#9A6700]" />
              <span>Filters & Refine</span>
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#001244] text-[#FFE7A8] text-[10px] font-bold flex items-center justify-center ml-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <div className="h-4 w-px bg-slate-300 mx-1" />
          </div>

          {/* Scrollable Quick Filter Chips (Single row on mobile with -mx-4 px-4, wrapping on desktop) */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-4 px-4 sm:mx-0 sm:px-0 flex-nowrap sm:flex-wrap flex-1">
            {/* All Pieces */}
            <button
              type="button"
              onClick={() => updateParam('sort', null)}
              className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full whitespace-nowrap transition-all font-semibold text-[11px] sm:text-xs cursor-pointer shrink-0 ${
                !currentSort
                  ? 'bg-[#001244] text-[#FFE7A8] shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-[#D4AF37]'
              }`}
            >
              All Pieces ({total})
            </button>

            {/* In Stock */}
            <button
              type="button"
              onClick={() => updateParam('inStock', currentInStock ? null : true)}
              className={`flex items-center space-x-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
                currentInStock
                  ? 'bg-[#001244] text-[#FFE7A8] border-[#001244]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37]'
              }`}
            >
              <span>In Stock</span>
              {currentInStock && <Check className="w-3 h-3 text-[#FFE7A8]" />}
            </button>

            {/* Best Sellers */}
            <button
              type="button"
              onClick={() => updateParam('sort', 'bestsellers')}
              className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full whitespace-nowrap transition-all font-semibold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer shrink-0 ${
                currentSort === 'bestsellers' || currentSort === 'bestseller'
                  ? 'bg-[#001244] text-[#E5C05B] ring-1 ring-[#D4AF37] shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-[#D4AF37]'
              }`}
            >
              <span className="text-amber-400">★</span> Best Sellers
            </button>

            {/* Curated Haute Couture */}
            <button
              type="button"
              onClick={() => updateParam('sort', 'featured')}
              className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full whitespace-nowrap transition-all font-semibold text-[11px] sm:text-xs flex items-center gap-1 cursor-pointer shrink-0 ${
                currentSort === 'featured'
                  ? 'bg-[#001244] text-[#E5C05B] ring-1 ring-[#D4AF37] shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-[#D4AF37]'
              }`}
            >
              <span className="text-amber-400">✦</span> Curated
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[11px] sm:text-xs text-[#9A6700] hover:underline font-semibold shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        {/* Active Filter Pills Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 py-3 border-b border-[#E2E6EE]">
            <span className="text-xs font-semibold text-slate-500 mr-1">Active:</span>

            {currentSubcategory && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                Subcategory: {currentSubcategory}
                <button type="button" onClick={() => updateParam('subcategory', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {currentColor && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                Tone: {currentColor}
                <button type="button" onClick={() => updateParam('color', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {currentFabric && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                Fabric: {currentFabric}
                <button type="button" onClick={() => updateParam('fabric', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {currentOccasion && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                Occasion: {currentOccasion}
                <button type="button" onClick={() => updateParam('occasion', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {currentSize && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                Size: {currentSize}
                <button type="button" onClick={() => updateParam('size', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {(currentMinPrice || currentMaxPrice) && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                ₹{currentMinPrice ? Number(currentMinPrice) / 100 : 0} – ₹{currentMaxPrice ? Number(currentMaxPrice) / 100 : 'Max'}
                <button
                  type="button"
                  onClick={() => {
                    updateParam('minPrice', null);
                    updateParam('maxPrice', null);
                    setMinPriceInput('');
                    setMaxPriceInput('');
                  }}
                >
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            {currentInStock && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#001244] text-[#FFE7A8] gap-1">
                In Stock Only
                <button type="button" onClick={() => updateParam('inStock', null)}>
                  <X className="w-3 h-3 hover:text-white" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs text-[#9A6700] hover:underline font-semibold ml-2"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Main Full-Width Products Grid */}
        <div className="mt-4 sm:mt-6 w-full">
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-6">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="bg-white p-3 rounded-sm border border-[#E2E6EE] space-y-3">
                  <Skeleton className="w-full aspect-3/4 rounded-xs" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-6 lg:gap-8">
                {products.map((prod) => (
                  <ProductCard key={prod._id || prod.id} product={prod} />
                ))}
              </div>

              {/* Enhanced Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 sm:mt-12 pt-6 border-t border-[#E2E6EE] pb-10 md:pb-0">
                  <p className="text-xs text-slate-500 font-medium">
                    Showing <span className="font-semibold text-[#001244]">{(page - 1) * currentLimit + 1}</span>–
                    <span className="font-semibold text-[#001244]">{Math.min(page * currentLimit, total)}</span> of{' '}
                    <span className="font-semibold text-[#001244]">{total}</span> creations
                  </p>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => updateParam('page', page - 1)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-xs border border-slate-300 bg-white text-[#001244] disabled:opacity-40 hover:border-[#D4AF37] transition-all cursor-pointer"
                    >
                      Previous
                    </button>

                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const pNum = idx + 1;
                      if (
                        pNum === 1 ||
                        pNum === totalPages ||
                        (pNum >= page - 1 && pNum <= page + 1)
                      ) {
                        return (
                          <button
                            key={pNum}
                            type="button"
                            onClick={() => updateParam('page', pNum)}
                            className={`w-8 h-8 text-xs font-semibold rounded-xs transition-all cursor-pointer ${
                              pNum === page
                                ? 'bg-[#001244] text-[#FFE7A8] shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-300 hover:border-[#D4AF37]'
                            }`}
                          >
                            {pNum}
                          </button>
                        );
                      }
                      if (pNum === page - 2 || pNum === page + 2) {
                        return (
                          <span key={pNum} className="text-slate-400 text-xs px-1">
                            ...
                          </span>
                        );
                      }
                      return null;
                    })}

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => updateParam('page', page + 1)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-xs border border-slate-300 bg-white text-[#001244] disabled:opacity-40 hover:border-[#D4AF37] transition-all cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Empty State */
            <div className="bg-white rounded-sm border border-[#E2E6EE] p-12 text-center max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 flex items-center justify-center mx-auto mb-4">
                <Filter className="w-8 h-8 text-[#9A6700]" />
              </div>
              <h3 className="font-serif font-bold text-lg text-[#001244] mb-2">No Matching Garments Found</h3>
              <p className="text-xs text-slate-500 mb-6">
                We could not find any luxury creations matching your selected filters. Please refine your search or clear filters to view the complete atelier collection.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[#001244] text-[#FFE7A8] rounded-xs hover:bg-[#001A5E] transition-colors cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Universal Slide-Over Refinement Drawer (Desktop & Mobile) */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          isFilterDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isFilterDrawerOpen}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          onClick={() => setIsFilterDrawerOpen(false)}
        />

        {/* Sliding Panel */}
        <div
          className={`relative ml-auto w-full max-w-md bg-white h-full shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
            isFilterDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E6EE] shrink-0 bg-white">
            <div className="flex items-center space-x-2">
              <SlidersHorizontal className="w-4 h-4 text-[#9A6700]" />
              <h2 className="font-serif font-bold text-base text-[#001244]">Refine Trousseau</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(false)}
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body Filters */}
          <div className="px-5 py-4 space-y-6 flex-1 overflow-y-auto">
            {/* In-Stock Toggle */}
            <div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#001244]">In-Stock Only</span>
                <input
                  type="checkbox"
                  checked={currentInStock}
                  onChange={(e) => updateParam('inStock', e.target.checked ? true : null)}
                  className="h-4 w-4 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                />
              </label>
            </div>

            {/* Sizes Filter */}
            <div className="pt-3 border-t border-[#E2E6EE]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Garment Size</h3>
              <div className="grid grid-cols-4 gap-2">
                {filterMeta.sizes.map((sz) => {
                  const isSelected = currentSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateParam('size', isSelected ? null : sz)}
                      className={`h-9 text-xs font-semibold rounded-xs border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#001244] text-[#FFE7A8] border-[#001244]'
                          : 'bg-[#FAF7F2] text-slate-700 border-slate-200 hover:border-[#D4AF37]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Artisanal Palette Swatches */}
            {filterMeta.colors?.length > 0 && (
              <div className="pt-3 border-t border-[#E2E6EE]">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Artisanal Palette</h3>
                  {currentColor && (
                    <button
                      type="button"
                      onClick={() => updateParam('color', null)}
                      className="text-[10px] text-[#9A6700] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {currentColor && (
                  <div className="flex items-center justify-between bg-stone-100 px-2 py-1 rounded-xs text-[11px] text-[#001244] font-medium mb-2.5">
                    <span className="truncate">Tone: <strong>{currentColor}</strong></span>
                    <button type="button" onClick={() => updateParam('color', null)} className="text-slate-400 hover:text-slate-700 ml-1">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-6 gap-2.5">
                  {(showAllColors ? filterMeta.colors : filterMeta.colors.slice(0, 18)).map((c) => {
                    const cName = typeof c === 'object' ? c.name : c;
                    const cHex = getSwatchHex(c);
                    const isSelected = currentColor.toLowerCase() === cName.toLowerCase();
                    return (
                      <button
                        key={cName}
                        type="button"
                        onClick={() => updateParam('color', isSelected ? null : cName)}
                        title={cName}
                        aria-label={cName}
                        className={`group relative flex items-center justify-center w-8 h-8 rounded-full transition-transform duration-150 hover:scale-110 focus:outline-none cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-offset-2 ring-[#001244] scale-105'
                            : 'ring-1 ring-stone-300 hover:ring-[#D4AF37]'
                        }`}
                        style={{ backgroundColor: cHex }}
                      >
                        {isSelected && (
                          <Check
                            className={`w-4 h-4 ${
                              ['#FFFFFF', '#FDFBF7', '#F8F9FA', '#FFE5B4', '#FFF8EE', '#F5F5DC'].includes(cHex.toUpperCase())
                                ? 'text-slate-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {filterMeta.colors.length > 18 && (
                  <button
                    type="button"
                    onClick={() => setShowAllColors((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#9A6700] hover:text-[#7D5300] mt-2.5 block text-left w-full transition-colors cursor-pointer"
                  >
                    {showAllColors ? '− Show fewer shades' : `+ Show ${filterMeta.colors.length - 18} more shades`}
                  </button>
                )}
              </div>
            )}

            {/* Fabric & Weave */}
            {filterMeta.fabrics?.length > 0 && (
              <div className="pt-3 border-t border-[#E2E6EE]">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Fabric & Weave</h3>
                  {currentFabric && (
                    <button
                      type="button"
                      onClick={() => updateParam('fabric', null)}
                      className="text-[10px] text-[#9A6700] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {filterMeta.fabrics.map((fab) => {
                    const isSelected = currentFabric.toLowerCase() === fab.toLowerCase();
                    return (
                      <label
                        key={fab}
                        onClick={() => updateParam('fabric', isSelected ? null : fab)}
                        className="flex items-center justify-between text-xs text-slate-700 hover:text-[#001244] cursor-pointer py-0.5"
                      >
                        <span className={`capitalize ${isSelected ? 'font-bold text-[#001244]' : ''}`}>{fab}</span>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          readOnly
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Occasion & Trousseau */}
            {filterMeta.occasions?.length > 0 && (
              <div className="pt-3 border-t border-[#E2E6EE]">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Occasion</h3>
                  {currentOccasion && (
                    <button
                      type="button"
                      onClick={() => updateParam('occasion', null)}
                      className="text-[10px] text-[#9A6700] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {filterMeta.occasions.map((occ) => {
                    const isSelected = currentOccasion.toLowerCase() === occ.toLowerCase();
                    return (
                      <label
                        key={occ}
                        onClick={() => updateParam('occasion', isSelected ? null : occ)}
                        className="flex items-center justify-between text-xs text-slate-700 hover:text-[#001244] cursor-pointer py-0.5"
                      >
                        <span className={`capitalize ${isSelected ? 'font-bold text-[#001244]' : ''}`}>{occ}</span>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          readOnly
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price Range */}
            <div className="pt-3 border-t border-[#E2E6EE]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Price Range (₹)</h3>
              <form onSubmit={handlePriceApply} className="space-y-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    placeholder="Min ₹"
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-2 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                  <input
                    type="number"
                    placeholder="Max ₹"
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-2 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 text-xs font-semibold bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] rounded-xs transition-colors cursor-pointer"
                >
                  Apply Price
                </button>
              </form>
            </div>
          </div>

          {/* Drawer Sticky Footer */}
          <div className="p-4 sm:p-5 border-t border-[#E2E6EE] flex gap-3 shrink-0 bg-white">
            <button
              type="button"
              onClick={clearAllFilters}
              className="w-1/2 py-2.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Reset All
            </button>
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(false)}
              className="w-1/2 py-2.5 text-xs font-semibold bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] rounded-lg transition-colors cursor-pointer shadow-xs"
            >
              Show {total} Creations
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductListingPage;
