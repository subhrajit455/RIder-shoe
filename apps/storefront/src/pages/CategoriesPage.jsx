import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Star, Sparkles } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { resolveImageUrl } from '../utils/imageUrl';

const FALLBACK_CATEGORY_IMG =
  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=400&q=80';

function getItemImage(item) {
  const raw =
    item?.image?.url ||
    (typeof item?.image === 'string' ? item.image : '') ||
    item?.imageUrl ||
    item?.thumbnail ||
    '';
  return resolveImageUrl(raw, FALLBACK_CATEGORY_IMG);
}

export function CategoriesPage() {
  const [audiences, setAudiences] = useState([]);
  const [homeCategories, setHomeCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTabKey, setSelectedTabKey] = useState('popular');

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        setIsLoading(true);
        const [menuRes, homeRes] = await Promise.allSettled([
          storefrontService.getStoreMenu(),
          storefrontService.getHome(),
        ]);

        if (!active) return;

        if (menuRes.status === 'fulfilled') {
          const menuData = menuRes.value?.data || menuRes.value || [];
          if (Array.isArray(menuData)) {
            setAudiences(menuData);
          }
        }

        if (homeRes.status === 'fulfilled') {
          const homeData = homeRes.value?.data || homeRes.value || {};
          if (Array.isArray(homeData.categories)) {
            setHomeCategories(homeData.categories);
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadCategories();
    return () => {
      active = false;
    };
  }, []);

  // Flatten all categories for the "Popular / All" view
  const allCategories = useMemo(() => {
    const map = new Map();
    audiences.forEach((aud) => {
      (aud.categories || []).forEach((cat) => {
        const key = String(cat._id || cat.slug || cat.name);
        if (!map.has(key)) {
          map.set(key, { ...cat, audienceName: aud.name });
        }
      });
    });
    homeCategories.forEach((cat) => {
      const key = String(cat._id || cat.slug || cat.name);
      if (!map.has(key)) {
        map.set(key, cat);
      }
    });
    return Array.from(map.values());
  }, [audiences, homeCategories]);

  const tabs = useMemo(() => {
    const list = [
      {
        key: 'popular',
        label: 'Popular',
        image: null,
        categories: allCategories,
      },
    ];
    audiences.forEach((aud, idx) => {
      const key = String(aud._id || aud.slug || idx);
      const cats = Array.isArray(aud.categories) ? aud.categories : [];
      const firstCatImg = cats[0] ? getItemImage(cats[0]) : FALLBACK_CATEGORY_IMG;
      list.push({
        key,
        label: aud.name || 'Collection',
        image: aud.image ? getItemImage(aud) : firstCatImg,
        categories: cats,
      });
    });
    return list;
  }, [audiences, allCategories]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.key === selectedTabKey) || tabs[0],
    [tabs, selectedTabKey]
  );

  return (
    <div className="bg-white min-h-[calc(100vh-8rem)]">
      <Seo
        title="Shop by Categories | Younora Atelier"
        description="Browse all luxury Indian ethnic and contemporary haute couture categories at Younora."
        canonicalUrl="/categories"
      />

      {/* ================================================================
          MOBILE SPLIT-PANE DIRECTORY (< md: 768px) — Reference App Style
         ================================================================ */}
      <div className="md:hidden flex h-[calc(100vh-7.5rem)] min-h-[480px] border-t border-[#EDE8DF] bg-white overflow-hidden">
        {/* Left Category Rail */}
        <aside
          aria-label="Category groups"
          className="w-[88px] shrink-0 bg-[#FAF7F2] border-r border-[#EDE8DF] overflow-y-auto no-scrollbar pb-16"
        >
          {isLoading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="p-3 flex flex-col items-center gap-1.5 border-b border-[#EDE8DF]/60">
                  <Skeleton className="w-11 h-11 rounded-full" />
                  <Skeleton className="w-12 h-2.5" />
                </div>
              ))
            : tabs.map((tab) => {
                const isActive = tab.key === activeTab?.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedTabKey(tab.key)}
                    className={`w-full relative flex flex-col items-center justify-center px-1.5 py-3 border-b border-[#EDE8DF]/70 transition-colors cursor-pointer ${
                      isActive ? 'bg-white text-[#001244] font-bold' : 'text-slate-600 hover:bg-white/60'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#001244]" />
                    )}
                    <div
                      className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center mb-1.5 border ${
                        isActive ? 'border-[#D4AF37] bg-[#FAF7F2]' : 'border-[#EDE8DF] bg-white'
                      }`}
                    >
                      {tab.key === 'popular' ? (
                        <Star className="w-5 h-5 text-[#D4AF37] fill-[#D4AF37]" />
                      ) : (
                        <img
                          src={tab.image}
                          alt={tab.label}
                          className="w-full h-full object-cover object-top"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_CATEGORY_IMG;
                          }}
                        />
                      )}
                    </div>
                    <span className="text-[10.5px] leading-tight text-center line-clamp-2">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
        </aside>

        {/* Right Category & Subcategory Grid */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 pb-20 space-y-6 bg-white">
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-400 font-bold shrink-0">
              {activeTab?.label || 'Popular'}
            </span>
            <div className="h-[1px] bg-slate-100 flex-1" />
          </div>

          {isLoading ? (
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <Skeleton className="w-16 h-16 rounded-full" />
                  <Skeleton className="w-14 h-3" />
                </div>
              ))}
            </div>
          ) : (activeTab?.categories || []).length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No categories available in this section yet.
            </div>
          ) : (
            <>
              {/* Top Grid for Selected Tab */}
              <div>
                <h2 className="text-sm font-bold text-[#001244] mb-3">
                  {activeTab?.key === 'popular' ? 'All Collections' : `${activeTab?.label} Edit`}
                </h2>
                <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
                  {(activeTab?.categories || []).map((cat, idx) => (
                    <Link
                      key={cat._id || cat.slug || idx}
                      to={`/products?category=${cat.slug || cat._id}`}
                      className="flex flex-col items-center text-center group"
                    >
                      <div className="w-16 h-16 rounded-full overflow-hidden bg-[#FAF7F2] border border-[#EDE8DF] group-hover:border-[#D4AF37] transition-colors mb-1.5 shadow-2xs">
                        <img
                          src={getItemImage(cat)}
                          alt={cat.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_CATEGORY_IMG;
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-[#001244] leading-tight line-clamp-2">
                        {cat.name}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Subcategory Breakdown Sections */}
              {(activeTab?.categories || [])
                .filter((cat) => Array.isArray(cat.subcategories) && cat.subcategories.length > 0)
                .map((cat, cIdx) => (
                  <div key={cat._id || cat.slug || cIdx} className="pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-[#001244] uppercase tracking-wider">
                        {cat.name}
                      </h3>
                      <Link
                        to={`/products?category=${cat.slug || cat._id}`}
                        className="text-[10px] font-semibold text-[#B27D31] hover:underline"
                      >
                        View All
                      </Link>
                    </div>
                    <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
                      {cat.subcategories.map((sub, sIdx) => (
                        <Link
                          key={sub._id || sub.slug || sIdx}
                          to={`/products?subcategory=${sub.slug || sub._id}`}
                          className="flex flex-col items-center text-center group"
                        >
                          <div className="w-16 h-16 rounded-full overflow-hidden bg-[#FAF7F2] border border-[#EDE8DF] group-hover:border-[#D4AF37] transition-colors mb-1.5">
                            <img
                              src={getItemImage(sub)}
                              alt={sub.name}
                              loading="lazy"
                              className="w-full h-full object-cover object-top"
                              onError={(e) => {
                                e.currentTarget.src = getItemImage(cat);
                              }}
                            />
                          </div>
                          <span className="text-[11px] font-medium text-slate-700 leading-tight line-clamp-2">
                            {sub.name}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
            </>
          )}
        </div>
      </div>

      {/* ================================================================
          DESKTOP / FULL-SCREEN EDITORIAL DIRECTORY (>= md: 768px)
         ================================================================ */}
      <div className="hidden md:block max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#EDE8DF]">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] font-bold text-[#B27D31] mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Atelier Directory</span>
            </div>
            <h1 className="text-3xl font-bold text-[#001244] tracking-tight">
              Shop by Categories
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Explore handcrafted sarees, bridal lehengas, tailored kurtas, and luxury couture edits.
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#001244] text-[#001244] hover:bg-[#001244] hover:text-[#FFE7A8] text-xs font-semibold uppercase tracking-wider transition-colors shrink-0"
          >
            <span>Browse All Garments</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Audience Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const isActive = tab.key === activeTab?.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedTabKey(tab.key)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all border cursor-pointer ${
                  isActive
                    ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-xs'
                    : 'bg-[#FAF7F2] text-slate-700 border-[#EDE8DF] hover:border-[#D4AF37]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Desktop Editorial Grid */}
        {isLoading ? (
          <div className="grid grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-100 p-3 space-y-3">
                <Skeleton className="aspect-[4/3] w-full rounded-xl" />
                <Skeleton className="w-2/3 h-4" />
                <Skeleton className="w-1/2 h-3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 lg:grid-cols-4 gap-6">
            {(activeTab?.categories || []).map((cat, idx) => (
              <div
                key={cat._id || cat.slug || idx}
                className="group flex flex-col bg-white rounded-2xl border border-[#EDE8DF] hover:border-[#D4AF37] shadow-2xs hover:shadow-md transition-all duration-300 overflow-hidden p-3"
              >
                <Link
                  to={`/products?category=${cat.slug || cat._id}`}
                  className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#FAF7F2] mb-3 relative"
                >
                  <img
                    src={getItemImage(cat)}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CATEGORY_IMG;
                    }}
                  />
                </Link>

                <div className="px-1 flex-1 flex flex-col justify-between space-y-2.5">
                  <div>
                    <Link
                      to={`/products?category=${cat.slug || cat._id}`}
                      className="flex items-center justify-between text-base font-bold text-[#001244] group-hover:text-[#B27D31] transition-colors"
                    >
                      <span className="truncate">{cat.name}</span>
                      <ArrowRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-[#B27D31] transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>

                  {Array.isArray(cat.subcategories) && cat.subcategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                      {cat.subcategories.slice(0, 5).map((sub, sIdx) => (
                        <Link
                          key={sub._id || sub.slug || sIdx}
                          to={`/products?subcategory=${sub.slug || sub._id}`}
                          className="px-2 py-0.5 rounded-full bg-[#FAF7F2] hover:bg-[#001244] text-[11px] text-slate-600 hover:text-[#FFE7A8] border border-[#EDE8DF] transition-colors"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default CategoriesPage;
