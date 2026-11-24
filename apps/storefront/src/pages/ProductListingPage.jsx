import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import {
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
  Search,
  Check,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

const SORT_OPTIONS = [
  { value: '', label: 'Recommended' },
  { value: 'featured', label: 'Curated & Featured' },
  { value: 'bestsellers', label: 'Best Sellers' },
  { value: 'newest', label: 'New Arrivals' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Customer Rating' },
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
  'grey': '#808080',
  'slate grey': '#708090',
  'black': '#1A1816',
  'obsidian black': '#0B0B0C',
  'raw silk': '#E8DCC4',
  'plum': '#8E4585',
  'lavender': '#E6E6FA',
  'lilac': '#C8A2C8',
  'maroon': '#800000',
  'blue': '#0000FF',
  'green': '#008000',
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

const DISCOUNT_RANGES = [
  { label: '10% and above', min: 10 },
  { label: '20% and above', min: 20 },
  { label: '30% and above', min: 30 },
  { label: '40% and above', min: 40 },
  { label: '50% and above', min: 50 },
  { label: '60% and above', min: 60 },
];

export function ProductListingPage() {
  const { slug: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Data State
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Filter Drawer State (Mobile / Tablet)
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // Top Horizontal Dropdown State
  const [activeTopDropdown, setActiveTopDropdown] = useState(null);
  const topDropdownRef = useRef(null);

  // Sidebar Search Filters
  const [categorySearch, setCategorySearch] = useState('');
  const [brandSearch, setBrandSearch] = useState('');
  const [colorSearch, setColorSearch] = useState('');

  // Expandable "+ More" toggles
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [showAllFabrics, setShowAllFabrics] = useState(false);
  const [showAllOccasions, setShowAllOccasions] = useState(false);

  // Collapsible Sidebar Sections
  const [collapsedSections, setCollapsedSections] = useState({
    categories: false,
    brand: false,
    price: false,
    color: false,
    discount: false,
    size: false,
    fabric: false,
    occasion: false,
  });

  const toggleSection = (key) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Available facet filters from backend
  const [filterMeta, setFilterMeta] = useState({
    categories: [],
    colors: [],
    sizes: [],
    fabrics: [],
    occasions: [],
    brands: [],
    audiences: [],
    priceRange: { min: 0, max: 0 },
  });

  // Current applied filters from searchParams
  const currentCategory = categorySlug || searchParams.get('category') || '';
  const currentAudience = searchParams.get('audience') || '';
  const currentBrand = searchParams.get('brand') || '';
  const currentSubcategory = searchParams.get('subcategory') || '';
  const currentColor = searchParams.get('color') || '';
  const currentSize = searchParams.get('size') || '';
  const currentFabric = searchParams.get('fabric') || '';
  const currentOccasion = searchParams.get('occasion') || '';
  const currentMinPrice = searchParams.get('minPrice') || '';
  const currentMaxPrice = searchParams.get('maxPrice') || '';
  const currentDiscount = searchParams.get('discount') || '';
  const currentInStock = searchParams.get('inStock') === 'true';
  const currentSort = searchParams.get('sort') || '';
  const currentLimit = Number(searchParams.get('limit')) || 20; // 5 columns on desktop
  const currentQuery = searchParams.get('q') || searchParams.get('search') || '';
  const currentPage = Number(searchParams.get('page')) || 1;

  // Local draft inputs for price
  const [minPriceInput, setMinPriceInput] = useState(
    currentMinPrice ? String(Number(currentMinPrice) / 100) : ''
  );
  const [maxPriceInput, setMaxPriceInput] = useState(
    currentMaxPrice ? String(Number(currentMaxPrice) / 100) : ''
  );

  // Close top dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (topDropdownRef.current && !topDropdownRef.current.contains(e.target)) {
        setActiveTopDropdown(null);
      }
    }
    if (activeTopDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
    return undefined;
  }, [activeTopDropdown]);

  // Load real facet options from backend and store taxonomy
  useEffect(() => {
    async function fetchFilters() {
      try {
        const filterParams = {};
        if (currentCategory) filterParams.category = currentCategory;
        if (currentAudience) filterParams.audience = currentAudience;
        if (currentBrand) filterParams.brand = currentBrand;

        const [res, menuRes] = await Promise.allSettled([
          storefrontService.getFilters(filterParams),
          storefrontService.getStoreMenu(),
        ]);

        const data = res.status === 'fulfilled' ? (res.value?.data || res.value || {}) : {};
        const menuTree = menuRes.status === 'fulfilled' ? (menuRes.value?.data || menuRes.value || []) : [];

        const menuCategories = [];
        const menuAudiences = [];
        if (Array.isArray(menuTree)) {
          for (const aud of menuTree) {
            if (aud.name && !menuAudiences.includes(aud.name)) {
              menuAudiences.push(aud.name);
            }
            if (Array.isArray(aud.categories)) {
              for (const cat of aud.categories) {
                if (cat.name && !menuCategories.some((c) => (typeof c === 'object' ? c.name : c).toLowerCase() === cat.name.toLowerCase())) {
                  menuCategories.push(cat.name);
                }
              }
            }
          }
        }

        if (data) {
          setFilterMeta((prev) => ({
            ...prev,
            categories: data.categories?.length
              ? data.categories
              : (menuCategories.length ? menuCategories : prev.categories),
            colors: (data.colors?.length ? data.colors : prev.colors),
            sizes: (data.sizes?.length ? data.sizes : prev.sizes),
            fabrics: (data.fabrics?.length ? data.fabrics : prev.fabrics),
            occasions: (data.occasions?.length ? data.occasions : prev.occasions),
            brands: (data.brands?.length ? data.brands : prev.brands),
            audiences: (data.audiences?.length ? data.audiences : (menuAudiences.length ? menuAudiences : prev.audiences)),
            priceRange: data.priceRange || prev.priceRange,
          }));
        }
      } catch {
        // Fallback gracefully
      }
    }
    fetchFilters();
  }, [currentCategory, currentAudience, currentBrand]);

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
        if (currentBrand) params.brand = currentBrand;
        if (currentSubcategory) params.subcategory = currentSubcategory;
        if (currentColor) params.color = currentColor;
        if (currentSize) params.size = currentSize;
        if (currentFabric) params.fabric = currentFabric;
        if (currentOccasion) params.occasion = currentOccasion;
        if (currentMinPrice) params.minPrice = currentMinPrice;
        if (currentMaxPrice) params.maxPrice = currentMaxPrice;
        if (currentInStock) params.inStockOnly = true;
        if (currentQuery) params.search = currentQuery;
        if (currentDiscount) params.discount = currentDiscount;

        const res = await storefrontService.listProducts(params);

        const items = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : res?.products || res?.data?.products || res?.items || res?.data?.items || [];

        const meta = res?.meta || res?.data?.meta || {};
        const totalCount =
          typeof meta.total === 'number'
            ? meta.total
            : typeof res?.total === 'number'
              ? res.total
              : items.length;

        const pageNum =
          typeof meta.page === 'number'
            ? meta.page
            : typeof res?.page === 'number'
              ? res.page
              : currentPage;

        const totalPagesCount =
          typeof meta.totalPages === 'number'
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
    currentBrand,
    currentSubcategory,
    currentColor,
    currentSize,
    currentFabric,
    currentOccasion,
    currentMinPrice,
    currentMaxPrice,
    currentDiscount,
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
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next);
  }

  // Multi-selection helper (supports comma-separated values in URL)
  function toggleMultiParam(key, val) {
    const current = searchParams.get(key) || '';
    const items = current ? current.split(',').map((s) => s.trim().toLowerCase()) : [];
    const target = String(val).trim().toLowerCase();

    let updated;
    if (items.includes(target)) {
      updated = items.filter((item) => item !== target);
    } else {
      updated = [...items, target];
    }

    const next = new window.URLSearchParams(searchParams);
    if (updated.length > 0) {
      next.set(key, updated.join(','));
    } else {
      next.delete(key);
    }
    next.delete('page');
    setSearchParams(next);
  }

  function isMultiParamSelected(key, val) {
    const current = searchParams.get(key) || '';
    if (!current) return false;
    const items = current.split(',').map((s) => s.trim().toLowerCase());
    return items.includes(String(val).trim().toLowerCase());
  }

  function handlePriceApply(e) {
    e?.preventDefault();
    const next = new window.URLSearchParams(searchParams);
    if (minPriceInput) {
      next.set('minPrice', String(Number(minPriceInput) * 100)); // paise
    } else {
      next.delete('minPrice');
    }

    if (maxPriceInput) {
      next.set('maxPrice', String(Number(maxPriceInput) * 100)); // paise
    } else {
      next.delete('maxPrice');
    }
    next.delete('page');
    setSearchParams(next);
  }

  function clearAllFilters() {
    const next = new window.URLSearchParams();
    if (currentQuery) next.set('q', currentQuery);
    if (currentLimit !== 20) next.set('limit', String(currentLimit));
    setSearchParams(next);
    setMinPriceInput('');
    setMaxPriceInput('');
  }

  // Active filter count
  const activeFilterCount = useMemo(() => {
    return [
      Boolean(currentCategory && !categorySlug),
      Boolean(currentAudience),
      Boolean(currentBrand),
      Boolean(currentSubcategory),
      Boolean(currentColor),
      Boolean(currentSize),
      Boolean(currentFabric),
      Boolean(currentOccasion),
      Boolean(currentMinPrice || currentMaxPrice),
      Boolean(currentDiscount),
      currentInStock,
    ].filter(Boolean).length;
  }, [
    currentCategory,
    categorySlug,
    currentAudience,
    currentBrand,
    currentSubcategory,
    currentColor,
    currentSize,
    currentFabric,
    currentOccasion,
    currentMinPrice,
    currentMaxPrice,
    currentDiscount,
    currentInStock,
  ]);

  const hasActiveFilters = activeFilterCount > 0 || Boolean(currentSort);

  // Derive dynamic facets directly from live loaded products
  const liveFacets = useMemo(() => {
    const categoriesSet = new Set();
    const brandsSet = new Set();
    const fabricsSet = new Set();
    const occasionsSet = new Set();
    const sizesSet = new Set();
    const colorsMap = new Map();

    for (const p of products) {
      if (p.brand) brandsSet.add(p.brand);
      if (p.fabric) fabricsSet.add(p.fabric);
      if (p.occasion) occasionsSet.add(p.occasion);
      if (p.category) {
        const catName = typeof p.category === 'object' ? p.category.name : p.category;
        if (catName) categoriesSet.add(catName);
      }
      if (Array.isArray(p.colors)) {
        for (const c of p.colors) {
          const cName = typeof c === 'object' ? c.name : c;
          const cHex = typeof c === 'object' ? c.hex : '';
          if (cName && !colorsMap.has(cName.toLowerCase())) {
            colorsMap.set(cName.toLowerCase(), { name: cName, hex: cHex });
          }
        }
      }
      if (Array.isArray(p.variants)) {
        for (const v of p.variants) {
          if (v.size) sizesSet.add(v.size);
          if (v.color?.name && !colorsMap.has(v.color.name.toLowerCase())) {
            colorsMap.set(v.color.name.toLowerCase(), {
              name: v.color.name,
              hex: v.color.hex || '',
            });
          }
        }
      }
    }

    return {
      categories: Array.from(categoriesSet),
      brands: Array.from(brandsSet),
      fabrics: Array.from(fabricsSet),
      occasions: Array.from(occasionsSet),
      sizes: Array.from(sizesSet),
      colors: Array.from(colorsMap.values()),
    };
  }, [products]);

  // Combined real categories from filterMeta, store taxonomy, and live products
  const displayCategories = useMemo(() => {
    const names = new Set();
    if (Array.isArray(filterMeta.categories)) {
      for (const c of filterMeta.categories) {
        const name = typeof c === 'object' ? c.name : c;
        if (name) names.add(name);
      }
    }
    for (const c of liveFacets.categories) {
      if (c) names.add(c);
    }
    const list = Array.from(names);
    if (!categorySearch.trim()) return list;
    return list.filter((c) => c.toLowerCase().includes(categorySearch.toLowerCase().trim()));
  }, [filterMeta.categories, liveFacets.categories, categorySearch]);

  // Combined real brands from filterMeta and live products (No dummy brands)
  const displayBrands = useMemo(() => {
    const brandsSet = new Set();
    if (Array.isArray(filterMeta.brands)) {
      for (const b of filterMeta.brands) {
        if (b) brandsSet.add(b);
      }
    }
    for (const b of liveFacets.brands) {
      if (b) brandsSet.add(b);
    }
    if (brandsSet.size === 0) {
      brandsSet.add('YOUNORA');
    }
    const list = Array.from(brandsSet);
    if (!brandSearch.trim()) return list;
    return list.filter((b) => b.toLowerCase().includes(brandSearch.toLowerCase().trim()));
  }, [filterMeta.brands, liveFacets.brands, brandSearch]);

  // Combined real colors from filterMeta and live products (No dummy 24-palette)
  const displayColors = useMemo(() => {
    const map = new Map();
    if (Array.isArray(filterMeta.colors)) {
      for (const col of filterMeta.colors) {
        const name = typeof col === 'object' ? col.name : col;
        const hex = typeof col === 'object' ? col.hex : getSwatchHex(col);
        if (name && !map.has(name.toLowerCase())) {
          map.set(name.toLowerCase(), { name, hex: hex || getSwatchHex(name) });
        }
      }
    }
    for (const col of liveFacets.colors) {
      if (col.name && !map.has(col.name.toLowerCase())) {
        map.set(col.name.toLowerCase(), {
          name: col.name,
          hex: col.hex || getSwatchHex(col.name),
        });
      }
    }
    const list = Array.from(map.values());
    if (!colorSearch.trim()) return list;
    return list.filter((c) => c.name.toLowerCase().includes(colorSearch.toLowerCase().trim()));
  }, [filterMeta.colors, liveFacets.colors, colorSearch]);

  // Real fabrics from filterMeta and live products
  const displayFabrics = useMemo(() => {
    const set = new Set();
    if (Array.isArray(filterMeta.fabrics)) {
      for (const f of filterMeta.fabrics) if (f) set.add(f);
    }
    for (const f of liveFacets.fabrics) if (f) set.add(f);
    return Array.from(set);
  }, [filterMeta.fabrics, liveFacets.fabrics]);

  // Real occasions from filterMeta and live products
  const displayOccasions = useMemo(() => {
    const set = new Set();
    if (Array.isArray(filterMeta.occasions)) {
      for (const o of filterMeta.occasions) if (o) set.add(o);
    }
    for (const o of liveFacets.occasions) if (o) set.add(o);
    return Array.from(set);
  }, [filterMeta.occasions, liveFacets.occasions]);

  // Real sizes from filterMeta and live products
  const displaySizes = useMemo(() => {
    const set = new Set();
    if (Array.isArray(filterMeta.sizes)) {
      for (const s of filterMeta.sizes) if (s) set.add(s);
    }
    for (const s of liveFacets.sizes) if (s) set.add(s);
    const list = Array.from(set);
    return list.length > 0 ? list : STANDARD_SIZES;
  }, [filterMeta.sizes, liveFacets.sizes]);

  // Real audiences from filterMeta
  const displayAudiences = useMemo(() => {
    const set = new Set(['Women', 'Men']);
    if (Array.isArray(filterMeta.audiences)) {
      for (const a of filterMeta.audiences) {
        const name = typeof a === 'object' ? a.name : a;
        if (name) set.add(name);
      }
    }
    return Array.from(set);
  }, [filterMeta.audiences]);

  // Dynamic counts for each facet value from currently loaded products
  const facetCounts = useMemo(() => {
    const counts = {
      categories: {},
      brands: {},
      colors: {},
      fabrics: {},
      occasions: {},
      sizes: {},
    };

    for (const p of products) {
      const cat = (typeof p.category === 'object' ? p.category?.name : p.category) || '';
      if (cat) {
        const k = cat.toLowerCase();
        counts.categories[k] = (counts.categories[k] || 0) + 1;
      }
      const br = (p.brand || 'YOUNORA').toLowerCase();
      counts.brands[br] = (counts.brands[br] || 0) + 1;

      if (p.fabric) {
        const f = p.fabric.toLowerCase();
        counts.fabrics[f] = (counts.fabrics[f] || 0) + 1;
      }
      if (p.occasion) {
        const o = p.occasion.toLowerCase();
        counts.occasions[o] = (counts.occasions[o] || 0) + 1;
      }
      if (Array.isArray(p.colors)) {
        for (const c of p.colors) {
          const cName = (typeof c === 'object' ? c.name : c) || '';
          if (cName) {
            const ck = cName.toLowerCase();
            counts.colors[ck] = (counts.colors[ck] || 0) + 1;
          }
        }
      }
      if (Array.isArray(p.variants)) {
        for (const v of p.variants) {
          if (v.size) {
            const sk = v.size.toUpperCase();
            counts.sizes[sk] = (counts.sizes[sk] || 0) + 1;
          }
          if (v.color?.name) {
            const ck = v.color.name.toLowerCase();
            counts.colors[ck] = (counts.colors[ck] || 0) + 1;
          }
        }
      }
    }
    return counts;
  }, [products]);

  // Dynamic Category / Page Title
  const pageTitle = useMemo(() => {
    if (categorySlug) return categorySlug.replace(/-/g, ' ');
    if (currentCategory) return currentCategory.split(',')[0].replace(/-/g, ' ');
    if (currentQuery) return `Results for "${currentQuery}"`;
    if (currentAudience) return `${currentAudience} Haute Couture`;
    return 'Haute Couture Collection';
  }, [categorySlug, currentCategory, currentQuery, currentAudience]);

  return (
    <div className="bg-white min-h-screen py-3 sm:py-5">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <Seo
          title={categorySlug ? `${categorySlug.replace(/-/g, ' ')} Couture Collection` : 'All Garments & Silks'}
          description="Explore the Younora luxury trousseau edit: authentic Chanderi, Banarasi, and Mulberry silks."
          canonicalUrl={categorySlug ? `/category/${categorySlug}` : '/products'}
          breadcrumbs={[
            { name: 'Home', path: '/' },
            { name: 'Clothing', path: '/products' },
            ...(categorySlug ? [{ name: categorySlug, path: `/category/${categorySlug}` }] : []),
          ]}
        />

        {/* 1. Page Header & Breadcrumb (Screenshot 1: Compact at the top left) */}
        <div className="mb-3">
          <nav className="flex items-center space-x-1.5 text-[11px] text-slate-500 mb-1" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-[#E84E1B] transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link to="/products" className="hover:text-[#E84E1B] transition-colors">
              Clothing
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-900 capitalize">
              {pageTitle}
            </span>
          </nav>

          <div className="flex items-baseline space-x-2">
            <h1 className="text-sm sm:text-base md:text-lg font-bold text-slate-900 tracking-tight capitalize">
              {pageTitle}
            </h1>
            <span className="text-xs text-slate-500 font-medium">
              - Showing {total} items
            </span>
          </div>
        </div>

        {/* Mobile Action Bar: Filters & Refine Button + Sort */}
        <div className="grid grid-cols-2 gap-2 mb-3 lg:hidden">
          <button
            type="button"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="flex items-center justify-center space-x-1.5 py-2 px-3 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 active:bg-slate-50 shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E84E1B]" />
            <span>Filters & Refine</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#E84E1B] text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="relative flex items-center justify-center bg-white border border-slate-300 rounded px-2.5 py-2 shadow-2xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#E84E1B] mr-1.5 shrink-0" />
            <select
              value={currentSort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer w-full truncate pr-2"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort by: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2. Desktop Two-Column Layout (Screenshot 1: Permanent Left Sidebar + Right Products Area) */}
        {/* 2. Desktop Two-Column Layout (Screenshot 1: Permanent Left Sidebar + Right Products Area) */}
        <div className="flex w-full items-stretch gap-4 xl:gap-6">
          {/* =========================================================================
              LEFT SIDEBAR (Desktop Permanent Filter Sidebar ~220-250px)
              ========================================================================= */}
          <aside className="hidden lg:block w-52 xl:w-60 shrink-0 border-r border-slate-200 pr-4 xl:pr-5 select-none">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto no-scrollbar pb-6">
              {/* Sidebar Top: "FILTERS" and "CLEAR ALL" */}
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-900">FILTERS</span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-[11px] font-bold text-[#E84E1B] hover:underline uppercase tracking-wide cursor-pointer"
                  >
                    CLEAR ALL
                  </button>
                )}
              </div>

              {/* Filter Section 1: Gender / Audience */}
              <div className="pb-3 mb-3 border-b border-slate-200 space-y-1.5">
                {displayAudiences.map((aud) => {
                  const audKey = aud.toLowerCase();
                  const isChecked = currentAudience.toLowerCase() === audKey;
                  return (
                    <label key={aud} className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer font-medium hover:text-[#E84E1B]">
                      <input
                        type="radio"
                        name="sidebar_gender"
                        checked={isChecked}
                        onChange={() => updateParam('audience', isChecked ? null : audKey)}
                        className="accent-[#E84E1B] w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>{aud}</span>
                    </label>
                  );
                })}
              </div>

              {/* Filter Section 2: Categories */}
              {displayCategories.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('categories')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('categories');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      CATEGORIES
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Search className="w-3.5 h-3.5" />
                      {collapsedSections.categories ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                  </div>
                  {!collapsedSections.categories && (
                    <>
                      {displayCategories.length > 6 && (
                        <div className="mb-2">
                          <input
                            type="text"
                            placeholder="Search categories..."
                            value={categorySearch}
                            onChange={(e) => setCategorySearch(e.target.value)}
                            className="w-full text-[11px] px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                          />
                        </div>
                      )}
                      <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar pr-1">
                        {(showAllCategories ? displayCategories : displayCategories.slice(0, 6)).map((cat) => {
                          const isChecked = isMultiParamSelected('category', cat) || currentCategory.toLowerCase() === cat.toLowerCase();
                          const count = facetCounts.categories[cat.toLowerCase()];
                          return (
                            <label
                              key={cat}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMultiParam('category', cat)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                                />
                                <span className={`truncate text-xs ${isChecked ? 'font-bold text-slate-900' : ''}`}>{cat}</span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {displayCategories.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllCategories((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#E84E1B] hover:underline mt-1.5 block cursor-pointer"
                        >
                          {showAllCategories ? '- Less' : `+ ${displayCategories.length - 6} more`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Filter Section 3: Brand */}
              {displayBrands.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('brand')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('brand');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      BRAND
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Search className="w-3.5 h-3.5" />
                      {collapsedSections.brand ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                  </div>
                  {!collapsedSections.brand && (
                    <>
                      {displayBrands.length > 6 && (
                        <div className="mb-2">
                          <input
                            type="text"
                            placeholder="Search brands..."
                            value={brandSearch}
                            onChange={(e) => setBrandSearch(e.target.value)}
                            className="w-full text-[11px] px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                          />
                        </div>
                      )}
                      <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar pr-1">
                        {(showAllBrands ? displayBrands : displayBrands.slice(0, 6)).map((brand) => {
                          const isChecked = isMultiParamSelected('brand', brand);
                          const count = facetCounts.brands[brand.toLowerCase()];
                          return (
                            <label
                              key={brand}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMultiParam('brand', brand)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                                />
                                <span className={`truncate text-xs ${isChecked ? 'font-bold text-slate-900' : ''}`}>{brand}</span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {displayBrands.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllBrands((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#E84E1B] hover:underline mt-1.5 block cursor-pointer"
                        >
                          {showAllBrands ? '- Less' : `+ ${displayBrands.length - 6} more`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Filter Section 4: Price */}
              <div className="pb-3 mb-3 border-b border-slate-200">
                <div
                  onClick={() => toggleSection('price')}
                  className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') toggleSection('price');
                  }}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                    PRICE
                  </span>
                  {collapsedSections.price ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </div>
                {!collapsedSections.price && (
                  <form onSubmit={handlePriceApply} className="space-y-2">
                    <div className="flex items-center space-x-1.5">
                      <input
                        type="number"
                        placeholder="Min ₹"
                        value={minPriceInput}
                        onChange={(e) => setMinPriceInput(e.target.value)}
                        className="w-1/2 px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                      />
                      <span className="text-slate-400 text-xs">to</span>
                      <input
                        type="number"
                        placeholder="Max ₹"
                        value={maxPriceInput}
                        onChange={(e) => setMaxPriceInput(e.target.value)}
                        className="w-1/2 px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-1 text-xs font-semibold bg-[#E84E1B] text-white hover:bg-[#D14112] rounded transition-colors cursor-pointer"
                    >
                      Apply Price
                    </button>
                  </form>
                )}
              </div>

              {/* Filter Section 5: Color */}
              {displayColors.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('color')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('color');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      COLOR
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Search className="w-3.5 h-3.5" />
                      {collapsedSections.color ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                  </div>
                  {!collapsedSections.color && (
                    <>
                      {displayColors.length > 6 && (
                        <div className="mb-2">
                          <input
                            type="text"
                            placeholder="Search colors..."
                            value={colorSearch}
                            onChange={(e) => setColorSearch(e.target.value)}
                            className="w-full text-[11px] px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                          />
                        </div>
                      )}
                      <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar pr-1">
                        {(showAllColors ? displayColors : displayColors.slice(0, 7)).map((col) => {
                          const cName = typeof col === 'object' ? col.name : col;
                          const cHex = getSwatchHex(col);
                          const isChecked = isMultiParamSelected('color', cName);
                          const count = facetCounts.colors[cName.toLowerCase()];
                          return (
                            <label
                              key={cName}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMultiParam('color', cName)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                                />
                                <span
                                  className="w-3 h-3 rounded-full shrink-0 border border-slate-200 shadow-2xs"
                                  style={{ backgroundColor: cHex }}
                                />
                                <span className={`truncate text-xs capitalize ${isChecked ? 'font-bold text-slate-900' : ''}`}>
                                  {cName}
                                </span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {displayColors.length > 7 && (
                        <button
                          type="button"
                          onClick={() => setShowAllColors((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#E84E1B] hover:underline mt-1.5 block cursor-pointer"
                        >
                          {showAllColors ? '- Less' : `+ ${displayColors.length - 7} more`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Filter Section 6: Discount Range */}
              <div className="pb-3 mb-3 border-b border-slate-200">
                <div
                  onClick={() => toggleSection('discount')}
                  className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') toggleSection('discount');
                  }}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                    DISCOUNT RANGE
                  </span>
                  {collapsedSections.discount ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </div>
                {!collapsedSections.discount && (
                  <div className="space-y-1.5">
                    {DISCOUNT_RANGES.map((disc) => {
                      const isChecked = currentDiscount === String(disc.min);
                      return (
                        <label
                          key={disc.min}
                          className="flex items-center gap-2 text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                        >
                          <input
                            type="radio"
                            name="sidebar_discount"
                            checked={isChecked}
                            onChange={() => updateParam('discount', isChecked ? null : disc.min)}
                            className="accent-[#E84E1B] w-3.5 h-3.5 cursor-pointer"
                          />
                          <span className={isChecked ? 'font-bold text-slate-900' : ''}>{disc.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Filter Section 7: Garment Size (Screenshot 2) */}
              {displaySizes.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('size')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('size');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      GARMENT SIZE
                    </span>
                    {collapsedSections.size ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  {!collapsedSections.size && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {displaySizes.map((sz) => {
                        const isSelected = isMultiParamSelected('size', sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleMultiParam('size', sz)}
                            className={`h-7 text-[11px] font-semibold rounded border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#E84E1B] text-white border-[#E84E1B]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#E84E1B]'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Filter Section 8: Fabric & Weave (Screenshot 2) */}
              {displayFabrics.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('fabric')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('fabric');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      FABRIC & WEAVE
                    </span>
                    {collapsedSections.fabric ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  {!collapsedSections.fabric && (
                    <>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pr-1">
                        {(showAllFabrics ? displayFabrics : displayFabrics.slice(0, 5)).map((fab) => {
                          const isChecked = isMultiParamSelected('fabric', fab);
                          const count = facetCounts.fabrics[fab.toLowerCase()];
                          return (
                            <label
                              key={fab}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMultiParam('fabric', fab)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                                />
                                <span className={`truncate text-xs capitalize ${isChecked ? 'font-bold text-slate-900' : ''}`}>
                                  {fab}
                                </span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {displayFabrics.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllFabrics((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#E84E1B] hover:underline mt-1.5 block cursor-pointer"
                        >
                          {showAllFabrics ? '- Less' : `+ ${displayFabrics.length - 5} more`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Filter Section 9: Occasion (Screenshot 2) */}
              {displayOccasions.length > 0 && (
                <div className="pb-3 mb-3 border-b border-slate-200">
                  <div
                    onClick={() => toggleSection('occasion')}
                    className="flex items-center justify-between mb-2 cursor-pointer select-none group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') toggleSection('occasion');
                    }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 group-hover:text-[#E84E1B] transition-colors">
                      OCCASION
                    </span>
                    {collapsedSections.occasion ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  {!collapsedSections.occasion && (
                    <>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pr-1">
                        {(showAllOccasions ? displayOccasions : displayOccasions.slice(0, 5)).map((occ) => {
                          const isChecked = isMultiParamSelected('occasion', occ);
                          const count = facetCounts.occasions[occ.toLowerCase()];
                          return (
                            <label
                              key={occ}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMultiParam('occasion', occ)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                                />
                                <span className={`truncate text-xs capitalize ${isChecked ? 'font-bold text-slate-900' : ''}`}>
                                  {occ}
                                </span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {displayOccasions.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllOccasions((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#E84E1B] hover:underline mt-1.5 block cursor-pointer"
                        >
                          {showAllOccasions ? '- Less' : `+ ${displayOccasions.length - 5} more`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Filter Section 10: In-Stock Items */}
              <div className="pb-3 mb-3 border-b border-slate-200">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-semibold text-slate-900">In-Stock Ready</span>
                  <input
                    type="checkbox"
                    checked={currentInStock}
                    onChange={(e) => updateParam('inStock', e.target.checked ? true : null)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </aside>

          {/* =========================================================================
              RIGHT MAIN LISTING AREA
              ========================================================================= */}
          <main className="flex-1 min-w-0">
            {/* 3. Horizontal Filter Navigation Bar (Screenshot 1) */}
            <div
              ref={topDropdownRef}
              className="relative flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-200"
            >
              {/* Left Horizontal Dropdowns (Categories, Fabrics, Occasions, Sizes, Colors) */}
              <div className="hidden sm:flex items-center gap-2 flex-wrap">
                {/* Categories Dropdown */}
                {displayCategories.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveTopDropdown(activeTopDropdown === 'category' ? null : 'category')}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        currentCategory
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>Categories</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {activeTopDropdown === 'category' && (
                      <div className="absolute top-full left-0 mt-1 w-52 bg-white border border-slate-200 shadow-xl rounded-md p-2.5 z-40 max-h-60 overflow-y-auto no-scrollbar space-y-1 animate-in fade-in duration-100">
                        {displayCategories.map((cat) => (
                          <label
                            key={cat}
                            className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-1"
                          >
                            <div className="flex items-center gap-2 truncate pr-1">
                              <input
                                type="checkbox"
                                checked={isMultiParamSelected('category', cat) || currentCategory.toLowerCase() === cat.toLowerCase()}
                                onChange={() => toggleMultiParam('category', cat)}
                                className="accent-[#E84E1B] rounded cursor-pointer"
                              />
                              <span className="capitalize truncate">{cat}</span>
                            </div>
                            {facetCounts.categories[cat.toLowerCase()] !== undefined && (
                              <span className="text-[10px] text-slate-400 font-normal shrink-0">
                                ({facetCounts.categories[cat.toLowerCase()]})
                              </span>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Fabric Types Dropdown */}
                {displayFabrics.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveTopDropdown(activeTopDropdown === 'fabric' ? null : 'fabric')}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        currentFabric
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>Fabric Types</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {activeTopDropdown === 'fabric' && (
                      <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 shadow-xl rounded-md p-2.5 z-40 space-y-1 animate-in fade-in duration-100">
                        {displayFabrics.map((fab) => (
                          <label
                            key={fab}
                            className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-1"
                          >
                            <div className="flex items-center gap-2 truncate pr-1">
                              <input
                                type="checkbox"
                                checked={isMultiParamSelected('fabric', fab)}
                                onChange={() => toggleMultiParam('fabric', fab)}
                                className="accent-[#E84E1B] rounded cursor-pointer"
                              />
                              <span className="capitalize">{fab}</span>
                            </div>
                            {facetCounts.fabrics[fab.toLowerCase()] !== undefined && (
                              <span className="text-[10px] text-slate-400 font-normal shrink-0">
                                ({facetCounts.fabrics[fab.toLowerCase()]})
                              </span>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Occasions Dropdown */}
                {displayOccasions.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveTopDropdown(activeTopDropdown === 'occasion' ? null : 'occasion')}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        currentOccasion
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>Occasions</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {activeTopDropdown === 'occasion' && (
                      <div className="absolute top-full left-0 mt-1 w-52 bg-white border border-slate-200 shadow-xl rounded-md p-2.5 z-40 space-y-1 animate-in fade-in duration-100">
                        {displayOccasions.map((occ) => (
                          <label
                            key={occ}
                            className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-1"
                          >
                            <div className="flex items-center gap-2 truncate pr-1">
                              <input
                                type="checkbox"
                                checked={isMultiParamSelected('occasion', occ)}
                                onChange={() => toggleMultiParam('occasion', occ)}
                                className="accent-[#E84E1B] rounded cursor-pointer"
                              />
                              <span className="capitalize">{occ}</span>
                            </div>
                            {facetCounts.occasions[occ.toLowerCase()] !== undefined && (
                              <span className="text-[10px] text-slate-400 font-normal shrink-0">
                                ({facetCounts.occasions[occ.toLowerCase()]})
                              </span>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Garment Sizes Dropdown */}
                {displaySizes.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveTopDropdown(activeTopDropdown === 'size' ? null : 'size')}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        currentSize
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>Sizes</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {activeTopDropdown === 'size' && (
                      <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 shadow-xl rounded-md p-2.5 z-40 animate-in fade-in duration-100">
                        <div className="grid grid-cols-3 gap-1.5">
                          {displaySizes.map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => toggleMultiParam('size', sz)}
                              className={`h-7 text-xs font-semibold rounded border transition-all cursor-pointer ${
                                isMultiParamSelected('size', sz)
                                  ? 'bg-[#E84E1B] text-white border-[#E84E1B]'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#E84E1B]'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Artisanal Colors Dropdown */}
                {displayColors.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveTopDropdown(activeTopDropdown === 'color' ? null : 'color')}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        currentColor
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>Colors</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {activeTopDropdown === 'color' && (
                      <div className="absolute top-full left-0 mt-1 w-56 bg-white border border-slate-200 shadow-xl rounded-md p-2.5 z-40 max-h-60 overflow-y-auto no-scrollbar space-y-1 animate-in fade-in duration-100">
                        {displayColors.slice(0, 12).map((col) => {
                          const cName = typeof col === 'object' ? col.name : col;
                          const cHex = getSwatchHex(col);
                          const count = facetCounts.colors[cName.toLowerCase()];
                          return (
                            <label
                              key={cName}
                              className="flex items-center justify-between text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-1"
                            >
                              <div className="flex items-center gap-2 truncate pr-1">
                                <input
                                  type="checkbox"
                                  checked={isMultiParamSelected('color', cName)}
                                  onChange={() => toggleMultiParam('color', cName)}
                                  className="accent-[#E84E1B] rounded cursor-pointer"
                                />
                                <span className="w-3 h-3 rounded-full border border-slate-300 shrink-0" style={{ backgroundColor: cHex }} />
                                <span className="capitalize truncate">{cName}</span>
                              </div>
                              {count !== undefined && (
                                <span className="text-[10px] text-slate-400 font-normal shrink-0">({count})</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* In Stock Button */}
                <button
                  type="button"
                  onClick={() => updateParam('inStock', currentInStock ? null : true)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                    currentInStock
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span>In Stock</span>
                  {currentInStock && <Check className="w-3 h-3 text-white" />}
                </button>
              </div>

              {/* Right: "Sort by : Recommended v" Dropdown (Screenshot 1) */}
              <div className="flex items-center gap-2 ml-auto">
                <div className="relative flex items-center bg-white border border-slate-200 rounded px-3 py-1 hover:border-slate-300 transition-colors">
                  <span className="text-xs text-slate-500 mr-1.5 whitespace-nowrap">Sort by :</span>
                  <select
                    value={currentSort}
                    onChange={(e) => updateParam('sort', e.target.value)}
                    className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer pr-3"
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

            {/* 4. Removable Filter Chips Bar (Screenshot 1: below horizontal nav) */}
            {hasActiveFilters && (
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-100 flex-wrap">
                {currentCategory && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Category: {currentCategory}
                    <button type="button" onClick={() => updateParam('category', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentAudience && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Gender: {currentAudience}
                    <button type="button" onClick={() => updateParam('audience', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentBrand && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Brand: {currentBrand}
                    <button type="button" onClick={() => updateParam('brand', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentColor && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Color: {currentColor}
                    <button type="button" onClick={() => updateParam('color', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentSize && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Size: {currentSize}
                    <button type="button" onClick={() => updateParam('size', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentFabric && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Fabric: {currentFabric}
                    <button type="button" onClick={() => updateParam('fabric', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentOccasion && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    Occasion: {currentOccasion}
                    <button type="button" onClick={() => updateParam('occasion', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {(currentMinPrice || currentMaxPrice) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    ₹{currentMinPrice ? Number(currentMinPrice) / 100 : 0} – ₹{currentMaxPrice ? Number(currentMaxPrice) / 100 : 'Max'}
                    <button
                      type="button"
                      onClick={() => {
                        updateParam('minPrice', null);
                        updateParam('maxPrice', null);
                        setMinPriceInput('');
                        setMaxPriceInput('');
                      }}
                      className="hover:text-[#E84E1B]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentDiscount && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    {currentDiscount}% OFF & above
                    <button type="button" onClick={() => updateParam('discount', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentInStock && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                    In Stock Only
                    <button type="button" onClick={() => updateParam('inStock', null)} className="hover:text-[#E84E1B]">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-bold text-[#E84E1B] hover:underline uppercase ml-1 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            )}

            {/* 5. Product Grid (Screenshot 1: 5 Columns on Desktop) */}
            <div className="w-full">
              {isLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div key={idx} className="bg-white p-2 rounded border border-slate-100 space-y-2">
                      <Skeleton className="w-full aspect-[3/4] rounded-lg" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  ))}
                </div>
              ) : products.length > 0 ? (
                <div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 xl:gap-4">
                    {products.map((prod) => (
                      <ProductCard key={prod._id || prod.id} product={prod} />
                    ))}
                  </div>
                </div>
              ) : (
                /* Empty State */
                <div className="bg-white rounded border border-slate-200 p-12 text-center max-w-lg mx-auto my-8">
                  <div className="w-14 h-14 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto mb-3">
                    <Filter className="w-6 h-6 text-[#E84E1B]" />
                  </div>
                  <h3 className="font-bold text-base text-slate-900 mb-1">No Matching Garments Found</h3>
                  <p className="text-xs text-slate-500 mb-5">
                    We could not find any luxury creations matching your selected filters. Please refine your search or clear filters to view the complete atelier collection.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-5 py-2 text-xs font-bold uppercase tracking-wider bg-[#E84E1B] text-white rounded hover:bg-[#D14112] transition-colors cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                </div>
              )}
            </div>
          </main>
        </div>

        {/* Full-Width Pagination Bar (Fits with the filter column) */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 pt-6 border-t border-slate-200 pb-10 md:pb-6">
            <p className="text-xs text-slate-500 font-medium">
              Showing <span className="font-semibold text-slate-900">{(page - 1) * currentLimit + 1}</span>–
              <span className="font-semibold text-slate-900">{Math.min(page * currentLimit, total)}</span> of{' '}
              <span className="font-semibold text-slate-900">{total}</span> creations
            </p>

            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateParam('page', page - 1)}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 bg-white text-slate-900 disabled:opacity-40 hover:border-[#E84E1B] transition-all cursor-pointer"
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
                      className={`w-8 h-8 text-xs font-semibold rounded transition-all cursor-pointer ${
                        pNum === page
                          ? 'bg-[#E84E1B] text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-300 hover:border-[#E84E1B]'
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
                className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 bg-white text-slate-900 disabled:opacity-40 hover:border-[#E84E1B] transition-all cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          6. FILTER DRAWER – MOBILE & TABLET (Screenshot 2: Slide-in Drawer from Right)
          ========================================================================= */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          isFilterDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isFilterDrawerOpen}
      >
        {/* Backdrop Overlay */}
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          onClick={() => setIsFilterDrawerOpen(false)}
        />

        {/* Sliding Panel from Right */}
        <div
          className={`relative ml-auto w-full max-w-md bg-white h-full shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
            isFilterDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Drawer Sticky Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0 bg-white">
            <div className="flex items-center space-x-2">
              <SlidersHorizontal className="w-4 h-4 text-[#E84E1B]" />
              <h2 className="font-bold text-base text-slate-900">Refine Trousseau</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(false)}
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body Filters (Independently Scrollable) */}
          <div className="px-5 py-4 space-y-5 flex-1 overflow-y-auto">
            {/* In-Stock Toggle */}
            <div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-slate-900">In-Stock Only</span>
                <input
                  type="checkbox"
                  checked={currentInStock}
                  onChange={(e) => updateParam('inStock', e.target.checked ? true : null)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] focus:ring-[#E84E1B]"
                />
              </label>
            </div>

            {/* Garment Size (Screenshot 2) */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Garment Size</h3>
              <div className="grid grid-cols-4 gap-2">
                {displaySizes.map((sz) => {
                  const isSelected = isMultiParamSelected('size', sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleMultiParam('size', sz)}
                      className={`h-9 text-xs font-semibold rounded border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#E84E1B] text-white border-[#E84E1B]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#E84E1B]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Artisanal Palette Swatches (Screenshot 2) */}
            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Artisanal Palette</h3>
                {currentColor && (
                  <button
                    type="button"
                    onClick={() => updateParam('color', null)}
                    className="text-[10px] text-[#E84E1B] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-6 gap-2.5">
                {displayColors.slice(0, 18).map((c) => {
                  const cName = typeof c === 'object' ? c.name : c;
                  const cHex = getSwatchHex(c);
                  const isSelected = isMultiParamSelected('color', cName);
                  return (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => toggleMultiParam('color', cName)}
                      title={cName}
                      aria-label={cName}
                      className={`group relative flex items-center justify-center w-8 h-8 rounded-full transition-transform hover:scale-110 focus:outline-none cursor-pointer ${
                        isSelected ? 'ring-2 ring-offset-2 ring-[#E84E1B] scale-105' : 'ring-1 ring-slate-300'
                      }`}
                      style={{ backgroundColor: cHex }}
                    >
                      {isSelected && (
                        <Check
                          className={`w-4 h-4 ${
                            ['#FFFFFF', '#FDFBF7', '#F8F9FA', '#FFE5B4', '#F5F5DC'].includes(cHex.toUpperCase())
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Categories */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Categories</h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pr-1">
                {displayCategories.map((cat) => {
                  const isChecked = isMultiParamSelected('category', cat);
                  return (
                    <label key={cat} className="flex items-center gap-2 text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleMultiParam('category', cat)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] cursor-pointer"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Fabric & Weave (Screenshot 2) */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Fabric & Weave</h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pr-1">
                {displayFabrics.map((fab) => {
                  const isChecked = isMultiParamSelected('fabric', fab);
                  return (
                    <label key={fab} className="flex items-center gap-2 text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleMultiParam('fabric', fab)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] cursor-pointer"
                      />
                      <span className="capitalize">{fab}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Occasion (Screenshot 2) */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Occasion</h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pr-1">
                {displayOccasions.map((occ) => {
                  const isChecked = isMultiParamSelected('occasion', occ);
                  return (
                    <label key={occ} className="flex items-center gap-2 text-xs text-slate-700 hover:text-slate-900 cursor-pointer py-0.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleMultiParam('occasion', occ)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-[#E84E1B] text-[#E84E1B] cursor-pointer"
                      />
                      <span className="capitalize">{occ}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Price Range (Screenshot 2) */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Price Range (₹)</h3>
              <form onSubmit={handlePriceApply} className="space-y-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    placeholder="Min ₹"
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                  />
                  <input
                    type="number"
                    placeholder="Max ₹"
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    className="w-1/2 px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#E84E1B]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 text-xs font-semibold bg-[#E84E1B] text-white hover:bg-[#D14112] rounded transition-colors cursor-pointer"
                >
                  Apply Price
                </button>
              </form>
            </div>
          </div>

          {/* Drawer Sticky Footer: "Reset All" & "Show N Creations" (Screenshot 2) */}
          <div className="p-4 sm:p-5 border-t border-slate-200 flex gap-3 shrink-0 bg-white">
            <button
              type="button"
              onClick={clearAllFilters}
              className="w-1/2 py-2.5 text-xs font-semibold border border-slate-300 rounded text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Reset All
            </button>
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(false)}
              className="w-1/2 py-2.5 text-xs font-semibold bg-[#E84E1B] text-white hover:bg-[#D14112] rounded transition-colors cursor-pointer shadow-xs"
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
