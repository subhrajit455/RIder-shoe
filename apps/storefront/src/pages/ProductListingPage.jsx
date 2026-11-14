import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { Filter, X, ChevronDown, Check, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { Button, Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

const SORT_OPTIONS = [
  { value: 'newest', label: 'New Arrivals' },
  { value: 'popular', label: 'Popular & Best Sellers' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
];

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
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Available facet filters from backend
  const [filterMeta, setFilterMeta] = useState({
    categories: [],
    colors: [],
    sizes: STANDARD_SIZES,
    priceRange: { min: 0, max: 10000000 },
  });

  // Current applied filters from searchParams
  const currentCategory = categorySlug || searchParams.get('category') || '';
  const currentAudience = searchParams.get('audience') || '';
  const currentSubcategory = searchParams.get('subcategory') || '';
  const currentColor = searchParams.get('color') || '';
  const currentSize = searchParams.get('size') || '';
  const currentMinPrice = searchParams.get('minPrice') || '';
  const currentMaxPrice = searchParams.get('maxPrice') || '';
  const currentInStock = searchParams.get('inStock') === 'true';
  const currentSort = searchParams.get('sort') || 'newest';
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
          limit: 12,
          sort: currentSort,
        };

        if (currentCategory) params.category = currentCategory;
        if (currentAudience) params.audience = currentAudience;
        if (currentSubcategory) params.subcategory = currentSubcategory;
        if (currentColor) params.color = currentColor;
        if (currentSize) params.size = currentSize;
        if (currentMinPrice) params.minPrice = currentMinPrice;
        if (currentMaxPrice) params.maxPrice = currentMaxPrice;
        if (currentInStock) params.inStockOnly = true;
        if (currentQuery) params.search = currentQuery;

        const res = await storefrontService.listProducts(params);
        const data = res?.data || res || {};
        const items = data.products || data.items || (Array.isArray(data) ? data : []);
        setProducts(items);
        setTotal(data.total || data.meta?.total || items.length);
        setPage(data.page || data.meta?.page || currentPage);
        setTotalPages(data.totalPages || data.meta?.totalPages || Math.ceil((data.total || items.length) / 12) || 1);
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
    currentCategory,
    currentAudience,
    currentSubcategory,
    currentColor,
    currentSize,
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
    setSearchParams(next);
    setMinPriceInput('');
    setMaxPriceInput('');
  }

  const hasActiveFilters =
    Boolean(currentCategory && !categorySlug) ||
    Boolean(currentSubcategory) ||
    Boolean(currentColor) ||
    Boolean(currentSize) ||
    Boolean(currentMinPrice) ||
    Boolean(currentMaxPrice) ||
    currentInStock;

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
        <div className="flex flex-col md:flex-row md:items-end justify-between pb-6 border-b border-[#E2E6EE] gap-4">
          <div>
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#001244] tracking-tight capitalize">
              {categorySlug ? categorySlug.replace(/-/g, ' ') : currentQuery ? `Results for "${currentQuery}"` : 'Haute Couture Collection'}
            </h1>
            <p className="text-xs md:text-sm text-slate-600 mt-1">
              Showing <span className="font-semibold text-[#001244]">{total}</span> authentic handcrafted creations
            </p>
          </div>

          {/* Action Row: Sort + Mobile Filter Button */}
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(true)}
              className="lg:hidden flex items-center space-x-2 px-3.5 py-2 bg-white border border-[#CBD5E1] rounded-sm text-xs font-semibold text-[#001244] hover:border-[#D4AF37]"
            >
              <Filter className="w-3.5 h-3.5 text-[#9A6700]" />
              <span>Filters {hasActiveFilters && '•'}</span>
            </button>

            <div className="relative flex items-center bg-white border border-[#CBD5E1] rounded-sm px-3 py-1.5 focus-within:border-[#D4AF37]">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#9A6700] mr-2 shrink-0" />
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mr-2 shrink-0">Sort:</span>
              <select
                value={currentSort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#001244] focus:outline-none cursor-pointer pr-4"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Active Filter Pills */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 py-3">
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
                Color: {currentColor}
                <button type="button" onClick={() => updateParam('color', null)}>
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
              Reset All
            </button>
          </div>
        )}

        {/* Content Layout: Filter Sidebar + Products Grid */}
        <div className="flex gap-8 mt-6">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0 space-y-6 bg-white p-5 rounded-sm border border-[#E2E6EE] shadow-xs self-start">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E6EE]">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-4 h-4 text-[#9A6700]" />
                <h2 className="font-serif font-bold text-sm text-[#001244] tracking-wide">Refine Trousseau</h2>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] text-[#9A6700] hover:underline font-semibold"
                >
                  Reset
                </button>
              )}
            </div>

            {/* In-Stock Toggle */}
            <div className="pt-2">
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
              <div className="grid grid-cols-4 gap-1.5">
                {filterMeta.sizes.map((sz) => {
                  const isSelected = currentSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateParam('size', isSelected ? null : sz)}
                      className={`h-8 text-xs font-semibold rounded-xs border transition-all ${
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

            {/* Colors Filter */}
            {filterMeta.colors?.length > 0 && (
              <div className="pt-3 border-t border-[#E2E6EE]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Artisanal Color</h3>
                <div className="flex flex-wrap gap-2">
                  {filterMeta.colors.map((c) => {
                    const cName = typeof c === 'object' ? c.name : c;
                    const cHex = typeof c === 'object' ? c.hex : '#001244';
                    const isSelected = currentColor.toLowerCase() === cName.toLowerCase();
                    return (
                      <button
                        key={cName}
                        type="button"
                        onClick={() => updateParam('color', isSelected ? null : cName)}
                        title={cName}
                        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs border transition-all ${
                          isSelected
                            ? 'bg-[#001244] text-white border-[#001244]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                          style={{ backgroundColor: cHex }}
                        />
                        <span>{cName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price Range Filter (Paise based) */}
            <div className="pt-3 border-t border-[#E2E6EE]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Price Range (₹)</h3>
              <form onSubmit={handlePriceApply} className="space-y-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    placeholder="Min ₹"
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                  <span className="text-slate-400 text-xs">–</span>
                  <input
                    type="number"
                    placeholder="Max ₹"
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 text-xs font-semibold bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] rounded-xs transition-colors"
                >
                  Apply Price
                </button>
              </form>
            </div>
          </aside>

          {/* Main Products Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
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
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                  {products.map((prod) => (
                    <ProductCard key={prod._id || prod.id} product={prod} />
                  ))}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center space-x-2 mt-12">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => updateParam('page', page - 1)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xs border border-slate-300 bg-white text-[#001244] disabled:opacity-40 hover:border-[#D4AF37]"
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
                            className={`w-8 h-8 text-xs font-semibold rounded-xs transition-all ${
                              pNum === page
                                ? 'bg-[#001244] text-[#FFE7A8]'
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
                      className="px-3 py-1.5 text-xs font-semibold rounded-xs border border-slate-300 bg-white text-[#001244] disabled:opacity-40 hover:border-[#D4AF37]"
                    >
                      Next
                    </button>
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
                  className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[#001244] text-[#FFE7A8] rounded-xs hover:bg-[#001A5E] transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filters Slide-Over Drawer */}
      {isMobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileFiltersOpen(false)}
          />

          <div className="relative ml-auto w-full max-w-xs bg-white h-full shadow-2xl flex flex-col p-5 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E6EE]">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-4 h-4 text-[#9A6700]" />
                <h2 className="font-serif font-bold text-base text-[#001244]">Filters</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-6 flex-1">
              {/* In-Stock Toggle */}
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-[#001244]">In-Stock Only</span>
                <input
                  type="checkbox"
                  checked={currentInStock}
                  onChange={(e) => updateParam('inStock', e.target.checked ? true : null)}
                  className="h-4 w-4 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                />
              </label>

              {/* Sizes */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Sizes</h3>
                <div className="grid grid-cols-4 gap-2">
                  {filterMeta.sizes.map((sz) => {
                    const isSelected = currentSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateParam('size', isSelected ? null : sz)}
                        className={`h-9 text-xs font-semibold rounded-xs border transition-all ${
                          isSelected
                            ? 'bg-[#001244] text-[#FFE7A8] border-[#001244]'
                            : 'bg-[#FAF7F2] text-slate-700 border-slate-200'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Price Range (₹)</h3>
                <form onSubmit={handlePriceApply} className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      placeholder="Min ₹"
                      value={minPriceInput}
                      onChange={(e) => setMinPriceInput(e.target.value)}
                      className="w-1/2 px-2.5 py-2 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs"
                    />
                    <input
                      type="number"
                      placeholder="Max ₹"
                      value={maxPriceInput}
                      onChange={(e) => setMaxPriceInput(e.target.value)}
                      className="w-1/2 px-2.5 py-2 text-xs bg-[#FAF7F2] border border-slate-200 rounded-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 text-xs font-semibold bg-[#001244] text-[#FFE7A8] rounded-xs"
                  >
                    Apply Price
                  </button>
                </form>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E6EE] flex gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="w-1/2 py-2.5 text-xs font-semibold border border-slate-300 rounded-xs text-slate-700"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                className="w-1/2 py-2.5 text-xs font-semibold bg-[#001244] text-[#FFE7A8] rounded-xs"
              >
                View Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProductListingPage;
