import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Truck,
  RotateCcw,
  Shield,
  Headphones,
  Star,
  ShoppingBag,
  Tag,
  Sparkles,
  Search,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { FeaturedCarousel } from '../components/catalog/FeaturedCarousel';
import { Button, Skeleton, formatPaise } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { resolveImageUrl } from '../utils/imageUrl';

export function HomePage() {
  const navigate = useNavigate();
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [_storeSettings, setStoreSettings] = useState(null);
  const [activeTab, setActiveTab] = useState('All');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load Home Data from API (with intelligent caching)
  const loadHomeData = React.useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    try {
      const [bannersRes, homeRes, productsRes, menuRes, settingsRes] = await Promise.all([
        storefrontService.getBanners({ forceRefresh }).catch(() => null),
        storefrontService.getHomePage({ forceRefresh }).catch(() => null),
        storefrontService.listProducts({ limit: 15 }).catch(() => null),
        typeof storefrontService.getStoreMenu === 'function'
          ? storefrontService.getStoreMenu().catch(() => null)
          : Promise.resolve(null),
        typeof storefrontService.getSettings === 'function'
          ? storefrontService.getSettings().catch(() => null)
          : Promise.resolve(null),
      ]);

      const rawBanners = bannersRes?.data || bannersRes || [];
      const homeData = homeRes?.data || homeRes || {};
      const homeBanners = Array.isArray(homeData.banners) ? homeData.banners : [];
      const mergedBanners = Array.isArray(rawBanners) && rawBanners.length > 0 ? rawBanners : homeBanners;
      setBanners(mergedBanners);

      const rawSections = homeData.homeSections || homeData.sections || [];
      setSections(Array.isArray(rawSections) ? rawSections : []);

      const settingsData = settingsRes?.data || settingsRes || {};
      setStoreSettings(settingsData);

      const menuList = Array.isArray(menuRes) ? menuRes : menuRes?.data || [];
      const menuCats = menuList.flatMap((aud) => (Array.isArray(aud.categories) ? aud.categories : []));
      const homeCats = Array.isArray(homeData.categories) && homeData.categories.length > 0
        ? homeData.categories
        : menuCats;
      setCategories(homeCats);

      const fallbackList = productsRes?.data || productsRes?.products || [];
      const featured = Array.isArray(homeData.featured) && homeData.featured.length > 0
        ? homeData.featured
        : fallbackList;
      const arrivals = Array.isArray(homeData.newArrivals) && homeData.newArrivals.length > 0
        ? homeData.newArrivals
        : fallbackList;

      setFeaturedProducts(featured);
      setNewArrivals(arrivals);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadHomeData(false);
  }, [loadHomeData]);

  // Real-time synchronization when admin updates slider or CMS content in CRM
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleCmsUpdate = () => {
      storefrontService.clearBannersCache?.();
      loadHomeData(true);
    };

    window.addEventListener('ynr_banners_updated', handleCmsUpdate);
    const onStorage = (e) => {
      if (e.key === 'ynr_banners_updated_at' || e.key === 'ynr_cms_updated_at') {
        handleCmsUpdate();
      }
    };
    window.addEventListener('storage', onStorage);

    let channel;
    if (typeof window.BroadcastChannel !== 'undefined') {
      try {
        channel = new window.BroadcastChannel('younora_cms_channel');
        channel.onmessage = (event) => {
          if (event?.data?.type === 'BANNERS_UPDATED' || event?.data?.type === 'CMS_UPDATED') {
            handleCmsUpdate();
          }
        };
      } catch {
        // BroadcastChannel unavailable
      }
    }

    return () => {
      window.removeEventListener('ynr_banners_updated', handleCmsUpdate);
      window.removeEventListener('storage', onStorage);
      if (channel) channel.close();
    };
  }, [loadHomeData]);

  // Dedicated CRM section detection
  const categorySection = React.useMemo(
    () => sections.find((s) => s.type === 'FEATURED_CATEGORIES'),
    [sections]
  );
  const newArrivalsSection = React.useMemo(
    () => sections.find((s) => s.type === 'NEW_ARRIVALS'),
    [sections]
  );
  const featuredSection = React.useMemo(
    () =>
      sections.find(
        (s) =>
          s.type === 'FEATURED_COLLECTION' ||
          s.type === 'BEST_SELLERS'
      ),
    [sections]
  );

  // Dynamic sections excluding ones placed in dedicated top slots
  const remainingDynamicSections = React.useMemo(() => {
    return sections.filter((s) => {
      const sId = s._id || s.id;
      if (categorySection && (categorySection._id || categorySection.id) === sId) return false;
      if (newArrivalsSection && (newArrivalsSection._id || newArrivalsSection.id) === sId) return false;
      return true;
    });
  }, [sections, categorySection, newArrivalsSection]);

  // Source list for new arrivals: expands products at the color variant level
  // When a new color variant is added to an existing product, it displays that newly added color variant as its own new arrival card
  const effectiveArrivals = React.useMemo(() => {
    const sourceProducts =
      Array.isArray(newArrivalsSection?.products) &&
      newArrivalsSection.products.filter(Boolean).length > 0
        ? newArrivalsSection.products.filter(Boolean)
        : newArrivals;

    if (!Array.isArray(sourceProducts) || sourceProducts.length === 0) {
      return [];
    }

    const expandedArrivals = [];

    sourceProducts.forEach((p) => {
      const colors = Array.isArray(p.colors) && p.colors.length > 0 ? p.colors : [];
      const variants = Array.isArray(p.variants) ? p.variants : [];

      if (colors.length <= 1) {
        expandedArrivals.push(p);
        return;
      }

      // Reverse so newly added color variants appear first as distinct new arrivals
      const reversedColors = [...colors].reverse();

      reversedColors.forEach((col, revIdx) => {
        const colorName = typeof col === 'object' ? col.name : col;
        const colorVariants = variants.filter((v) => {
          const vCol = typeof v.color === 'object' ? v.color?.name : v.color;
          return vCol && String(vCol).trim().toLowerCase() === String(colorName).trim().toLowerCase();
        });

        let colorSellingPrice = p.pricing?.sellingPrice ?? p.sellingPrice ?? p.priceRange?.minSelling;
        let colorMrp = p.pricing?.mrp ?? p.mrp ?? p.priceRange?.minMrp ?? colorSellingPrice;

        if (colorVariants.length > 0) {
          const sellPrices = colorVariants.map((v) => v.sellingPrice).filter((sp) => typeof sp === 'number');
          const mrpPrices = colorVariants.map((v) => v.mrp).filter((mp) => typeof mp === 'number');
          if (sellPrices.length > 0) colorSellingPrice = Math.min(...sellPrices);
          if (mrpPrices.length > 0) colorMrp = Math.min(...mrpPrices);
        }

        const colorImages = Array.isArray(col.images)
          ? col.images.map((img) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
          : [];
        const primaryImg = colorImages[0] || p.primaryImage;
        const secondaryImg = colorImages[1] || primaryImg;

        const reorderedColors = [
          col,
          ...colors.filter((c) => (typeof c === 'object' ? c.name : c) !== colorName),
        ];

        expandedArrivals.push({
          ...p,
          _id: `${p._id || p.id}_${colorName}`,
          parentId: p._id || p.id,
          initialColor: colorName,
          selectedColorName: colorName,
          colors: reorderedColors,
          primaryImage: primaryImg,
          secondaryImage: secondaryImg,
          images: colorImages.length > 0 ? colorImages : p.images,
          sellingPrice: colorSellingPrice,
          mrp: colorMrp,
          slugWithColor: `${p.slug}?color=${encodeURIComponent(colorName)}`,
          isNewArrivalVariant: revIdx === 0,
          badge:
            col.isBestSeller
              ? 'BEST SELLER'
              : col.isNewArrival
              ? 'NEW ARRIVAL'
              : col.isFeatured
              ? 'FEATURED'
              : revIdx === 0 && colors.length > 1
              ? 'NEW COLOR'
              : (p.badge || 'NEW'),
        });
      });
    });

    return expandedArrivals;
  }, [newArrivalsSection, newArrivals]);

  // Filter new arrivals by active category tab
  const filteredArrivals = React.useMemo(() => {
    if (activeTab === 'All') return effectiveArrivals;
    return effectiveArrivals.filter((p) => {
      const catName = (p.category?.name || p.audience?.name || '').toLowerCase();
      const tabLower = activeTab.toLowerCase();
      if (tabLower === 'women') return catName.includes('women') || catName.includes('dress') || catName.includes('top') || catName.includes('trouser') || catName.includes('anarkali') || catName.includes('saree') || catName.includes('suit');
      if (tabLower === 'men') return catName.includes('men') || catName.includes('shirt') || catName.includes('polo') || catName.includes('jacket') || catName.includes('sherwani') || catName.includes('kurta');
      if (tabLower === 'accessories') return catName.includes('access') || catName.includes('bag') || catName.includes('tote') || catName.includes('watch') || catName.includes('sneaker') || catName.includes('jutt');
      return true;
    });
  }, [effectiveArrivals, activeTab]);



  // Featured carousel is now handled by the FeaturedCarousel component

  // Default 6 Hero Slides when CRM banners are fewer than 5-6
  const defaultHeroSlides = [
    {
      id: '01',
      tag: 'TRENDING NOW',
      title: 'Discover Products You’ll Love',
      titleLine1: 'Discover Products',
      titleLine2: 'You’ll Love',
      subtitle: 'Shop the latest trending products curated for modern lifestyles.',
      link: '/products',
      image:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '02',
      tag: 'FOOTWEAR EDIT',
      title: 'Street Runner & Everyday Sneakers',
      titleLine1: 'Street Runner',
      titleLine2: '& Everyday Sneakers',
      subtitle: 'Breathable mesh sneakers, cushioned soles, and all-day comfort.',
      link: '/products?category=shoes',
      image:
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '03',
      tag: 'TIMEPIECES',
      title: 'Classic Chronograph Watches',
      titleLine1: 'Classic Chronograph',
      titleLine2: 'Watches',
      subtitle: 'Precision quartz movements and scratch-resistant mineral glass.',
      link: '/products?category=watches',
      image:
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '04',
      tag: 'CARRY & EYEWEAR',
      title: 'Urban Bags & Polarized Goggles',
      titleLine1: 'Urban Bags',
      titleLine2: '& Polarized Goggles',
      subtitle: 'UV400 polarized sunglasses and water-resistant daily backpacks.',
      link: '/products?category=bags',
      image:
        'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '05',
      tag: 'LEATHER ESSENTIALS',
      title: 'Genuine Leather Belts & Wallets',
      titleLine1: 'Genuine Leather',
      titleLine2: 'Belts & Wallets',
      subtitle: 'Reversible formal belts and compact RFID-protected wallets.',
      link: '/products?category=mens-wallets',
      image:
        'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '06',
      tag: 'SIGNATURE SCENTS',
      title: 'Long-Lasting Eau De Parfum',
      titleLine1: 'Long-Lasting',
      titleLine2: 'Eau De Parfum',
      subtitle: 'Crafted woody, spicy, and fresh fragrances for day-to-night wear.',
      link: '/products?category=perfumes',
      image:
        'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1200&q=80',
    },
  ];

  // Build 5-6 Hero Slides from CRM Home Page Banners (with fallback padding up to 6 slides)
  const heroSlides = React.useMemo(() => {
    const mappedFromCrm = banners.map((b, i) => {
      const rawTitle = (b.title || '').trim();
      const words = rawTitle.split(/\s+/);
      const mid = Math.ceil(words.length / 2);
      const fallbackSlide = defaultHeroSlides[i % defaultHeroSlides.length];
      const rawImage =
        (typeof b.image === 'string' ? b.image : null) ||
        b.image?.desktop?.url ||
        b.image?.url ||
        b.imageUrl ||
        b.image?.mobile?.url ||
        fallbackSlide.image;

      return {
        id: String(i + 1).padStart(2, '0'),
        tag: b.position === 'HERO_MAIN' ? 'TRENDING NOW' : (b.position || 'TRENDING NOW').replace(/_/g, ' '),
        title: rawTitle || fallbackSlide.title || `${fallbackSlide.titleLine1} ${fallbackSlide.titleLine2}`,
        titleLine1: words.length > 2 ? words.slice(0, mid).join(' ') : rawTitle || fallbackSlide.titleLine1,
        titleLine2: words.length > 2 ? words.slice(mid).join(' ') : fallbackSlide.titleLine2,
        subtitle:
          b.subtitle || 'Shop the latest trending products curated for modern lifestyles.',
        link: b.link || b.linkUrl || '/products',
        ctaText: b.ctaText || 'Shop Now',
        secondaryCtaText: b.secondaryCtaText || 'Explore Collection',
        image: resolveImageUrl(rawImage, fallbackSlide.image),
      };
    });

    if (mappedFromCrm.length >= 5) {
      return mappedFromCrm.slice(0, 6);
    }
    if (mappedFromCrm.length > 0) {
      const combined = [...mappedFromCrm];
      for (let i = mappedFromCrm.length; i < 6; i++) {
        combined.push({
          ...defaultHeroSlides[i % defaultHeroSlides.length],
          id: String(i + 1).padStart(2, '0'),
        });
      }
      return combined;
    }
    return defaultHeroSlides;
  }, [banners]);

  // Infinite auto-playing carousel for Hero section
  useEffect(() => {
    if (isHeroPaused || heroSlides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [isHeroPaused, heroSlides.length]);

  // Preload hero slide images so slide transitions never trigger browser network stalls or refetches
  useEffect(() => {
    if (Array.isArray(heroSlides) && heroSlides.length > 0 && typeof window !== 'undefined') {
      heroSlides.forEach((slide) => {
        if (slide.image && typeof window.Image !== 'undefined') {
          const img = new window.Image();
          img.src = slide.image;
        }
      });
    }
  }, [heroSlides]);

  const currentHero = heroSlides[heroSlideIdx % heroSlides.length] || heroSlides[0];

  // Floating product cards shown around the hero model (matching reference image)
  const heroFloatingProducts = React.useMemo(() => {
    const pool = featuredProducts.length > 0 ? featuredProducts : newArrivals;
    if (pool.length >= 4) {
      return pool.slice(0, 4).map((p) => ({
        name: p.name || p.title || 'Luxury Piece',
        slug: p.slug,
        pricePaise:
          p.pricing?.sellingPrice ??
          p.variants?.[0]?.sellingPrice ??
          p.priceRange?.minSelling ??
          1999900,
        image: resolveImageUrl(
          p.colors?.[0]?.images?.[0]?.url ||
          (typeof p.media?.images?.[0] === 'string' ? p.media.images[0] : p.media?.images?.[0]?.url) ||
          p.primaryImage,
          'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=300&q=80'
        ),
      }));
    }
    return [
      {
        name: 'Rider Street Runner Sneakers',
        slug: 'rider-street-runner-sneakers',
        pricePaise: 179900,
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Rider Classic Chronograph Watch',
        slug: 'rider-classic-chronograph-watch',
        pricePaise: 199900,
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Rider Urban Daypack',
        slug: 'rider-urban-daypack-backpack',
        pricePaise: 129900,
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Rider Midnight Oud EDP',
        slug: 'rider-midnight-oud-eau-de-parfum',
        pricePaise: 69900,
        image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=300&q=80',
      },
    ];
  }, [featuredProducts, newArrivals]);

  // Display Categories for "Shop by Categories" section
  const displayCategories = React.useMemo(() => {
    const fallbackCategories = [
      {
        _id: 'cat-shoes',
        name: 'Shoes',
        slug: 'shoes',
        image: { url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-watches',
        name: 'Watches',
        slug: 'watches',
        image: { url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-bags',
        name: 'Bags',
        slug: 'bags',
        image: { url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-goggles',
        name: 'Goggles & Sunglasses',
        slug: 'goggles-sunglasses',
        image: { url: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-crocs',
        name: 'Crocs & Sliders',
        slug: 'crocs-sliders',
        image: { url: 'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-perfumes',
        name: 'Perfumes',
        slug: 'perfumes',
        image: { url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=600&q=80' },
      },
    ];

    const curatedCats = Array.isArray(categorySection?.categories)
      ? categorySection.categories.filter(Boolean)
      : [];
    const sourceList = curatedCats.length > 0 ? curatedCats : categories;

    if (sourceList.length > 0) {
      return sourceList.slice(0, 6).map((c, idx) => ({
        _id: c._id || c.slug || idx,
        name: c.name,
        slug: c.slug || c._id,
        imageUrl: resolveImageUrl(
          c.image?.url ||
          (typeof c.image === 'string' ? c.image : '') ||
          c.imageUrl ||
          fallbackCategories[idx % fallbackCategories.length].image.url,
          fallbackCategories[idx % fallbackCategories.length].image.url
        ),
      }));
    }

    return fallbackCategories.map((c) => ({
      _id: c._id,
      name: c.name,
      slug: c.slug,
      imageUrl: c.image.url,
    }));
  }, [categories]);

  return (
    <div className="space-y-6 sm:space-y-16 pb-20 bg-white overflow-x-hidden w-full">
      <Seo
        title="Own Your Signature Style | Younora Haute Couture"
        description="Timeless pieces. Modern silhouettes. Made for the way you live. Explore our new season arrivals and verified batch lineage."
        canonicalUrl="/"
      />

      {/* Android App Quick Search Bar */}
      <div className="android-app-only !mt-0 bg-white border-b border-slate-100 px-4 py-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = appSearchQuery.trim();
            navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
          }}
          className="relative flex items-center"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={appSearchQuery}
            onChange={(e) => setAppSearchQuery(e.target.value)}
            placeholder="Search sarees, lehengas, kurtas..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-full bg-[#FAF7F2] border border-[#EDE8DF] text-[#001244] placeholder:text-slate-400 focus:outline-none focus:border-[#001244]"
          />
        </form>
      </div>

      {/* 1. Hero Section (Matching Reference Image with 5-6 CRM Banners Infinite Carousel) */}
      <section
        className="!mt-0 w-full bg-gradient-to-r from-[#F9F9F9] via-[#F4F4F4] to-[#EFEFEF] overflow-hidden relative"
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-10 pb-0">
          <div className="grid grid-cols-12 gap-3 sm:gap-6 lg:gap-8 items-center">
            {/* Left Column: Typography, Dual CTAs & Customer Social Proof */}
            <div className="col-span-7 sm:col-span-6 lg:col-span-6 xl:col-span-5 space-y-2.5 sm:space-y-4 lg:space-y-5 z-10 pb-6 sm:pb-8 lg:pb-12 pr-1 sm:pr-0">
              <span className="block text-[9px] sm:text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.2em] font-bold text-[#E84E1B]">
                {currentHero.tag}
              </span>

              <h1 className="font-sans font-extrabold text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[46px] xl:text-[52px] text-slate-950 tracking-tight leading-[1.24] sm:leading-[1.2] lg:leading-[1.18] max-w-xl whitespace-pre-line">
                {currentHero.title || `${currentHero.titleLine1 || ''} ${currentHero.titleLine2 || ''}`.trim()}
              </h1>

              <p className="text-[11px] sm:text-xs md:text-sm lg:text-base text-slate-600 font-normal leading-snug sm:leading-relaxed max-w-md line-clamp-3 sm:line-clamp-none">
                {currentHero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3.5 pt-1 sm:pt-2">
                <Link to={currentHero.link || '/products'}>
                  <Button className="bg-[#E84E1B] hover:bg-[#D14112] text-white px-3.5 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3 rounded-lg text-[10px] sm:text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all">
                    <span>{currentHero.ctaText || 'Shop Now'}</span>
                    <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
                  </Button>
                </Link>
                <Link to="/products">
                  <Button
                    variant="outline"
                    className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 px-3 sm:px-4 lg:px-6 py-2 sm:py-2.5 lg:py-3 rounded-lg text-[10px] sm:text-xs font-semibold transition-all"
                  >
                    {currentHero.secondaryCtaText || 'Explore Collection'}
                  </Button>
                </Link>
              </div>

            </div>

            {/* Right Column: Seamless Hero Photo & Floating Product Cards */}
            <div className="col-span-5 sm:col-span-6 lg:col-span-6 xl:col-span-7 relative flex items-end justify-center min-h-[220px] sm:min-h-[340px] md:min-h-[400px] lg:min-h-[480px]">
              {/* Organic Coral/Orange Studio Chair Shape Behind Hero Photo */}
              <div className="w-[140px] h-[120px] xs:w-[160px] xs:h-[135px] sm:w-[260px] sm:h-[190px] md:w-[320px] md:h-[230px] lg:w-[440px] lg:h-[300px] rounded-[60px] sm:rounded-[90px] lg:rounded-[120px] bg-gradient-to-br from-[#F05A36] via-[#E13D1D] to-[#B8280E] shadow-xl sm:shadow-2xl transform -rotate-12 translate-y-3 sm:translate-y-6 pointer-events-none absolute bottom-2 sm:bottom-4 z-0" />

              {/* Main Hero Image */}
              <img
                key={currentHero.image}
                src={currentHero.image}
                alt={currentHero.titleLine1}
                className="relative z-10 w-36 xs:w-44 sm:w-64 md:w-72 lg:w-[380px] xl:w-[430px] h-[210px] xs:h-[240px] sm:h-[320px] md:h-[380px] lg:h-[440px] xl:h-[460px] object-cover object-top rounded-t-[70px] xs:rounded-t-[80px] sm:rounded-t-[100px] lg:rounded-t-[140px] transition-all duration-700 select-none"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80';
                }}
              />

              {/* Floating Card 1: Top Left (Only on xl: 1280px+ where ample margin exists around model) */}
              {heroFloatingProducts[0] && (
                <Link
                  to={heroFloatingProducts[0].slug ? `/products/${heroFloatingProducts[0].slug}` : '/products'}
                  className="hidden xl:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute top-6 left-6 z-20 hover:-translate-y-1 transition-transform"
                >
                  <div className="h-20 w-full flex items-center justify-center mb-2 overflow-hidden">
                    <img
                      src={heroFloatingProducts[0].image}
                      alt={heroFloatingProducts[0].name}
                      className="max-h-full max-w-full object-contain rounded-lg"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-900 truncate leading-tight">
                    {heroFloatingProducts[0].name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {formatPaise(heroFloatingProducts[0].pricePaise)}
                  </span>
                </Link>
              )}

              {/* Floating Card 2: Mid-Bottom Left */}
              {heroFloatingProducts[1] && (
                <Link
                  to={heroFloatingProducts[1].slug ? `/products/${heroFloatingProducts[1].slug}` : '/products'}
                  className="hidden xl:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute bottom-16 left-2 z-20 hover:-translate-y-1 transition-transform"
                >
                  <div className="h-20 w-full flex items-center justify-center mb-2 overflow-hidden">
                    <img
                      src={heroFloatingProducts[1].image}
                      alt={heroFloatingProducts[1].name}
                      className="max-h-full max-w-full object-contain rounded-lg"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-900 truncate leading-tight">
                    {heroFloatingProducts[1].name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {formatPaise(heroFloatingProducts[1].pricePaise)}
                  </span>
                </Link>
              )}

              {/* Floating Card 3: Top Right */}
              {heroFloatingProducts[2] && (
                <Link
                  to={heroFloatingProducts[2].slug ? `/products/${heroFloatingProducts[2].slug}` : '/products'}
                  className="hidden xl:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute top-10 right-6 z-20 hover:-translate-y-1 transition-transform"
                >
                  <div className="h-20 w-full flex items-center justify-center mb-2 overflow-hidden">
                    <img
                      src={heroFloatingProducts[2].image}
                      alt={heroFloatingProducts[2].name}
                      className="max-h-full max-w-full object-contain rounded-lg"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-900 truncate leading-tight">
                    {heroFloatingProducts[2].name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {formatPaise(heroFloatingProducts[2].pricePaise)}
                  </span>
                </Link>
              )}

              {/* Floating Card 4: Bottom Right */}
              {heroFloatingProducts[3] && (
                <Link
                  to={heroFloatingProducts[3].slug ? `/products/${heroFloatingProducts[3].slug}` : '/products'}
                  className="hidden xl:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute bottom-6 right-6 z-20 hover:-translate-y-1 transition-transform"
                >
                  <div className="h-20 w-full flex items-center justify-center mb-2 overflow-hidden">
                    <img
                      src={heroFloatingProducts[3].image}
                      alt={heroFloatingProducts[3].name}
                      className="max-h-full max-w-full object-contain rounded-lg"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-900 truncate leading-tight">
                    {heroFloatingProducts[3].name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {formatPaise(heroFloatingProducts[3].pricePaise)}
                  </span>
                </Link>
              )}

              {/* Minimal Carousel Dots */}
              <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 z-30">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id || idx}
                    type="button"
                    onClick={() => setHeroSlideIdx(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all shadow-xs ${idx === heroSlideIdx % heroSlides.length
                      ? 'bg-[#E84E1B] scale-110'
                      : 'bg-white/90 hover:bg-white'
                      }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Benefits / Trust Pillars Stripe (Desktop: 4-Column Single Line, Mobile & Tablet: Infinite Single-Line Marquee) */}
      <section className="!mt-0 w-full border-t border-b border-slate-100 bg-white overflow-hidden">
        {/* Desktop View: Single Horizontal Line Evenly Distributed (md: 768px+) */}
        <div className="hidden md:grid md:grid-cols-4 items-center justify-items-center max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Truck className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[1.75]" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">Free Shipping</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Shield className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[1.75]" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">Secure Payments</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <RotateCcw className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[1.75]" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">Easy Returns</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Headphones className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[1.75]" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">24/7 Support</span>
          </div>
        </div>

        {/* Mobile & Tablet View: Infinite Smooth Marquee in a Single Line (below md: 768px) */}
        <div className="md:hidden relative w-full overflow-hidden py-2.5 bg-white">
          {/* Subtle gradient edge masks for luxury fade-in/fade-out */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-white to-transparent z-10" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-white to-transparent z-10" />

          <div className="flex w-max animate-trust-marquee">
            {/* Set 1 */}
            <div className="flex items-center gap-6 pr-6 shrink-0">
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Truck className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Free Shipping</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Shield className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Secure Payments</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <RotateCcw className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Easy Returns</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Headphones className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">24/7 Support</span>
              </div>
            </div>

            {/* Set 2 (Identical Clone for Seamless Infinite Loop) */}
            <div className="flex items-center gap-6 pr-6 shrink-0" aria-hidden="true">
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Truck className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Free Shipping</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Shield className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Secure Payments</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <RotateCcw className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">Easy Returns</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 text-slate-900 shrink-0">
                  <Headphones className="w-3.5 h-3.5 stroke-[1.75]" />
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">24/7 Support</span>
              </div>
            </div>
          </div>
        </div>

        <style>{`
          @keyframes trustMarquee {
            0% { transform: translate3d(-50%, 0, 0); }
            100% { transform: translate3d(0, 0, 0); }
          }
          .animate-trust-marquee {
            display: flex;
            width: max-content;
            animation: trustMarquee 20s linear infinite;
            will-change: transform;
          }
          .animate-trust-marquee:hover,
          .animate-trust-marquee:active {
            animation-play-state: paused;
          }
        `}</style>
      </section>

      {/* 3. Shop by Categories (Haute Couture Atelier Curations - Matching New Arrivals Modern Font Style) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3 sm:space-y-5">
        <div className="flex items-end justify-between gap-2 pb-2.5 sm:pb-3 border-b border-slate-100">
          <div>
            {/* <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-amber-700 mb-0.5">
              <Sparkles className="w-3 h-3 text-amber-600" />
              <span>{categorySection?.content || 'Atelier Curations'}</span>
            </div> */}
            <h2 className="font-sans font-bold text-lg sm:text-2xl text-slate-900 tracking-tight">
              {categorySection?.title || 'Shop by Categories'}
            </h2>
            {/* <p className="text-xs sm:text-sm text-slate-500 mt-0.5 hidden sm:block">
              {categorySection?.subtitle || 'Handcrafted heritage weaves, royal silhouettes, and timeless trousseau edits.'}
            </p> */}
          </div>
          <Link
            to="/categories"
            className="border border-slate-200 hover:border-slate-400 rounded-md px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold text-slate-700 flex items-center gap-1 sm:gap-1.5 transition-colors shrink-0"
          >
            <span>VIEW ALL</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </Link>
        </div>

        <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4 lg:gap-5 overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0">
          {displayCategories.map((cat, idx) => (
            <Link
              key={cat._id || cat.slug || idx}
              to={`/products?category=${cat.slug || cat._id}`}
              className="group relative flex flex-col shrink-0 w-[108px] snap-start sm:w-auto bg-white hover:bg-slate-50/80 rounded-xl sm:rounded-2xl p-1.5 sm:p-2 border border-slate-100 hover:border-slate-300 shadow-2xs hover:shadow-xs hover:-translate-y-0.5 transition-all duration-300 overflow-hidden cursor-pointer"
            >
              {/* Compact Image Container */}
              <div className="aspect-square sm:aspect-[4/3] w-full rounded-lg sm:rounded-xl overflow-hidden bg-[#F6F4F0] relative mb-1.5">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80';
                  }}
                />
              </div>

              {/* Compact Content Directly Below Image */}
              <div className="px-0.5 sm:px-1 pb-0.5 text-center sm:text-left">
                <h3 className="font-sans font-semibold text-[11px] sm:text-sm text-slate-900 group-hover:text-[#B33924] transition-colors leading-tight line-clamp-1">
                  {cat.name}
                </h3>

                <div className="hidden sm:flex items-center justify-between text-[11px] font-medium text-slate-500 group-hover:text-slate-800 mt-0.5 transition-colors">
                  <span>Explore Edit</span>
                  <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5 text-slate-400 group-hover:text-slate-700" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. "New Arrivals" Section (Clean 2-Row Mobile Header, Single Row Desktop) */}
      <section id="new-arrivals" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        <div className="border-b border-slate-100 pb-3 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-6">
          {/* Top row on mobile / Left group on desktop: Title & View All */}
          <div className="flex items-center justify-between sm:justify-start sm:gap-8">
            <div>
              <h2 className="font-sans font-bold text-lg sm:text-2xl text-slate-900 tracking-tight">
                {newArrivalsSection?.title || 'New Arrivals'}
              </h2>
              {newArrivalsSection?.subtitle && (
                <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">
                  {newArrivalsSection.subtitle}
                </p>
              )}
            </div>

            <Link
              to="/products"
              className="sm:hidden border border-slate-200 hover:border-slate-400 rounded-md px-2.5 py-1 text-[11px] font-semibold text-slate-700 flex items-center gap-1 transition-colors"
            >
              <span>VIEW ALL</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Bottom row on mobile (Full Width Clean Tabs) / Inline on desktop */}
          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-6 w-full sm:w-auto">
            {/* Category Filter Tabs */}
            <div className="flex items-center gap-3 sm:gap-5 overflow-x-auto no-scrollbar py-1">
              {['All', 'Women', 'Men', 'Accessories'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${activeTab === tab
                    ? 'text-[#B33924] font-bold border-b-2 border-[#B33924] pb-0.5'
                    : 'text-slate-500 hover:text-slate-800 pb-0.5'
                    }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Desktop View All Button */}
            <Link
              to="/products"
              className="hidden sm:flex border border-slate-200 hover:border-slate-400 rounded-md px-3.5 py-1 text-xs font-semibold text-slate-700 items-center gap-1.5 transition-colors shrink-0"
            >
              <span>VIEW ALL</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

                  {/* 5-Column Product Cards Grid (Matching Reference Image 2) */}
                  {isLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <div key={idx} className="space-y-2.5">
                          <Skeleton className="w-full aspect-[3/4] rounded-2xl" />
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      ))}
                    </div>
                  ) : filteredArrivals.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                      {filteredArrivals.slice(0, 10).map((prod) => (
                        <ProductCard key={prod._id || prod.id} product={prod} />
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center text-sm text-slate-400 bg-[#FAF7F2] rounded-2xl">
                      No products found in this category. Explore all creations.
                    </div>
                  )}
              </section>

              {/* 5. Special Offer Promotional Banner (Exact Match to Reference Image 2) */}


              {/* 6. Featured Products — Drag-to-Slide Luxury Carousel */}
              <FeaturedCarousel
                products={
                  featuredProducts.length > 0
                    ? featuredProducts
                    : Array.isArray(featuredSection?.products) && featuredSection.products.filter(Boolean).length > 0
                    ? featuredSection.products.filter(Boolean)
                    : []
                }
                tag="OUR COLLECTION"
                title="Featured Products"
                subtitle="Explore our most popular creations loved by customers."
              />

              {/* 7. Dynamic CMS Sections */}
              {remainingDynamicSections.length > 0 &&
                remainingDynamicSections.map((section, sIdx) => {
                  const secType = section.type;

                  // A. Promotional Dual / Triple Banners Grid or Hero Carousel
                  if (secType === 'BANNER_GRID' || secType === 'GRID_BANNER' || secType === 'HERO_CAROUSEL') {
                    const fallbackBanners = [
                      {
                        _id: `fb-1-${section._id || sIdx}`,
                        title: section.title || 'Royal Wedding Atelier',
                        subtitle: section.subtitle || 'Handcrafted Zardozi and heirloom Banarasi silks.',
                        link: '/products?category=lehengas',
                        image: {
                          desktop: {
                            url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1000&q=80',
                          },
                        },
                      },
                      {
                        _id: `fb-2-${section._id || sIdx}`,
                        title: 'Heirloom Handwoven Sarees',
                        subtitle: 'Pure Katan silk woven with real gold zari threads.',
                        link: '/products?category=sarees',
                        image: {
                          desktop: {
                            url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1000&q=80',
                          },
                        },
                      },
                    ];

                    const validBanners = Array.isArray(section.banners) ? section.banners.filter(Boolean) : [];
                    let displayBanners = [];
                    if (validBanners.length >= 2) {
                      displayBanners = validBanners;
                    } else if (validBanners.length === 1) {
                      displayBanners = [validBanners[0], fallbackBanners[1]];
                    } else if (banners.length >= 2) {
                      displayBanners = banners.slice(0, 2);
                    } else if (banners.length === 1) {
                      displayBanners = [banners[0], fallbackBanners[1]];
                    } else {
                      displayBanners = fallbackBanners;
                    }

                    // A1. Single Full-Width Hero Showcase for HERO_CAROUSEL
                    if (secType === 'HERO_CAROUSEL') {
                      const heroBanner = displayBanners[0];
                      const heroImg = resolveImageUrl(
                        (typeof heroBanner.image === 'string' ? heroBanner.image : null) ||
                        heroBanner.image?.desktop?.url ||
                        heroBanner.image?.url ||
                        heroBanner.imageUrl,
                        fallbackBanners[0].image.desktop.url
                      );

                      return (
                        <section key={section._id || sIdx} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
                            <div>
                              <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                                Featured Campaign
                              </span>
                              <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
                                {section.title}
                              </h2>
                              {section.subtitle && (
                                <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
                              )}
                            </div>
                            <Link
                              to={heroBanner.link || heroBanner.linkUrl || '/products'}
                              className="text-xs font-semibold text-slate-700 hover:text-[#B33924] flex items-center gap-1 mt-2 sm:mt-0"
                            >
                              <span>Explore Edit</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>

                          <Link
                            to={heroBanner.link || heroBanner.linkUrl || '/products'}
                            className="group relative block w-full h-[260px] sm:h-[360px] lg:h-[420px] rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300"
                          >
                            <img
                              src={heroImg}
                              alt={heroBanner.title || section.title}
                              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = fallbackBanners[0].image.desktop.url;
                              }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10 group-hover:from-black/90 transition-all duration-300" />
                            <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-end text-white z-10 max-w-2xl">
                              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.24em] font-bold text-[#E5C05B] mb-2">
                                ATELIER HERO EDIT
                              </span>
                              <h3 className="font-serif font-bold text-xl sm:text-3xl lg:text-4xl text-white tracking-tight leading-snug">
                                {heroBanner.title || section.title}
                              </h3>
                              {(heroBanner.subtitle || section.subtitle) && (
                                <p className="text-xs sm:text-base text-slate-200 mt-2 font-light line-clamp-2">
                                  {heroBanner.subtitle || section.subtitle}
                                </p>
                              )}
                              <div className="mt-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white group-hover:text-[#E5C05B] transition-colors">
                                <span>Discover Haute Couture</span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                              </div>
                            </div>
                          </Link>
                        </section>
                      );
                    }

                    // A2. Dual Promotional Banners Grid
                    return (
                      <section key={section._id || sIdx} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
                          <div>
                            <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                              Promotional Campaign
                            </span>
                            <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
                              {section.title}
                            </h2>
                            {section.subtitle && (
                              <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
                            )}
                          </div>
                          <Link
                            to="/products"
                            className="text-xs font-semibold text-slate-700 hover:text-[#B33924] flex items-center gap-1 mt-2 sm:mt-0"
                          >
                            <span>Explore Edit</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                          {displayBanners.slice(0, 2).map((banner, bIdx) => {
                            const bannerImg = resolveImageUrl(
                              (typeof banner.image === 'string' ? banner.image : null) ||
                              banner.image?.desktop?.url ||
                              banner.image?.url ||
                              banner.imageUrl,
                              fallbackBanners[bIdx % fallbackBanners.length].image.desktop.url
                            );

                            return (
                              <Link
                                key={banner._id || bIdx}
                                to={banner.link || banner.linkUrl || '/products'}
                                className="group relative block h-[240px] sm:h-[300px] lg:h-[340px] rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300"
                              >
                                <img
                                  src={bannerImg}
                                  alt={banner.title || section.title}
                                  className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src =
                                      fallbackBanners[bIdx % fallbackBanners.length].image.desktop.url;
                                  }}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10 group-hover:from-black/90 transition-all duration-300" />
                                <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-end text-white z-10">
                                  <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] font-bold text-[#E5C05B] mb-1">
                                    {bIdx === 0 ? 'EXCLUSIVE EDIT' : 'ROYAL ATELIER'}
                                  </span>
                                  <h3 className="font-serif font-bold text-lg sm:text-2xl text-white tracking-tight leading-snug">
                                    {banner.title || section.title}
                                  </h3>
                                  {(banner.subtitle || section.subtitle) && (
                                    <p className="text-xs sm:text-sm text-slate-200 mt-1 line-clamp-2 max-w-md font-light">
                                      {banner.subtitle || section.subtitle}
                                    </p>
                                  )}
                                  <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#E5C05B] transition-colors">
                                    <span>Shop Collection</span>
                                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                                  </div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </section>
                    );
                  }

                  // B. Editorial Text Block / Artisan Manifesto / Custom Story
                  if (secType === 'TEXT_BLOCK') {
                    return (
                      <section key={section._id || sIdx} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="bg-[#FAF7F2] border border-[#EFE9DF] rounded-2xl p-6 sm:p-12 text-center shadow-2xs">
                          {section.subtitle && (
                            <span className="text-[10px] uppercase tracking-[0.24em] font-mono font-bold text-[#9A6700] block mb-2">
                              {section.subtitle}
                            </span>
                          )}
                          <h3 className="font-serif font-bold text-xl sm:text-3xl text-slate-900 mb-3">
                            {section.title}
                          </h3>
                          <p className="font-serif italic text-sm sm:text-base text-slate-700 leading-relaxed max-w-2xl mx-auto whitespace-pre-line">
                            &ldquo;{section.content || 'Every weave is a conversation between ancient craftsmanship and contemporary royal silhouettes. Handcrafted by master generational weavers.'}&rdquo;
                          </p>
                          <div className="mt-4 text-[11px] font-sans font-semibold tracking-wider uppercase text-slate-400">
                            &mdash; Atelier Younora Couture
                          </div>
                        </div>
                      </section>
                    );
                  }

                  // C. Featured Categories Grid
                  if (secType === 'FEATURED_CATEGORIES') {
                    return (
                      <section key={section._id || sIdx} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
                          <div>
                            {/* <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                              Atelier Craft
                            </span> */}
                            <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
                              {section.title}
                            </h2>
                            {section.subtitle && (
                              <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
                            )}
                          </div>
                          <Link
                            to="/products"
                            className="text-xs font-semibold text-slate-700 hover:text-[#B33924] flex items-center gap-1 mt-2 sm:mt-0"
                          >
                            <span>View All Categories</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4 lg:gap-5">
                          {(Array.isArray(section.categories) && section.categories.filter(Boolean).length > 0
                            ? section.categories.filter(Boolean).map((cat, idx) => ({
                                _id: cat._id || `cat-${idx}`,
                                name: cat.name || 'Category',
                                slug: cat.slug || cat._id,
                                imageUrl: resolveImageUrl(
                                  cat.image?.url || cat.imageUrl || cat.image,
                                  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80'
                                ),
                              }))
                            : displayCategories
                          ).map((cat, idx) => (
                            <Link
                              key={cat._id || cat.slug || idx}
                              to={`/products?category=${cat.slug || cat._id}`}
                              className="group relative flex flex-col bg-white hover:bg-slate-50/80 rounded-2xl p-2 border border-slate-100 hover:border-slate-300 shadow-2xs hover:shadow-xs hover:-translate-y-0.5 transition-all duration-300 overflow-hidden cursor-pointer"
                            >
                              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#F6F4F0] relative mb-1.5">
                                <img
                                  src={cat.imageUrl}
                                  alt={cat.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src =
                                      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80';
                                  }}
                                />
                              </div>
                              <div className="px-1 pb-0.5">
                                <h3 className="font-sans font-semibold text-xs sm:text-sm text-slate-900 group-hover:text-[#B33924] transition-colors leading-tight line-clamp-1">
                                  {cat.name}
                                </h3>
                                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-medium text-slate-500 group-hover:text-slate-800 mt-0.5 transition-colors">
                                  <span>Explore Edit</span>
                                  <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5 text-slate-400 group-hover:text-slate-700" />
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </section>
                    );
                  }

                  // D. Product-Based Sections (FEATURED_COLLECTION, BEST_SELLERS, NEW_ARRIVALS, EDITORIAL_GRID, etc.)
                  const curatedEditorialFallbackProducts = [
                    {
                      _id: `efb-1-${section._id || sIdx}`,
                      name: 'Banarasi Katan Silk Saree',
                      slug: 'banarasi-katan-silk-saree',
                      brand: 'Younora Heritage',
                      rating: 4.9,
                      isFeatured: true,
                      pricing: { sellingPrice: 1899900, mrp: 2499900 },
                      primaryImage: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80',
                      category: { name: 'Sarees', slug: 'sarees' },
                    },
                    {
                      _id: `efb-2-${section._id || sIdx}`,
                      name: 'Chanderi Zari Anarkali Suit',
                      slug: 'chanderi-zari-anarkali-suit',
                      brand: 'Younora Royal',
                      rating: 4.8,
                      isNewArrival: true,
                      pricing: { sellingPrice: 1499900, mrp: 1999900 },
                      primaryImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
                      category: { name: 'Suits', slug: 'suits' },
                    },
                    {
                      _id: `efb-3-${section._id || sIdx}`,
                      name: 'Handcrafted Zardozi Bridal Lehenga',
                      slug: 'handcrafted-zardozi-bridal-lehenga',
                      brand: 'Younora Atelier',
                      rating: 5.0,
                      isBestSeller: true,
                      pricing: { sellingPrice: 3499900, mrp: 4500000 },
                      primaryImage: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80',
                      category: { name: 'Lehengas', slug: 'lehengas' },
                    },
                    {
                      _id: `efb-4-${section._id || sIdx}`,
                      name: 'Raw Silk Ceremonial Sherwani',
                      slug: 'raw-silk-embroidered-sherwani',
                      brand: 'Younora Bespoke',
                      rating: 4.9,
                      isFeatured: true,
                      pricing: { sellingPrice: 2899900, mrp: 3800000 },
                      primaryImage: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=600&q=80',
                      category: { name: 'Sherwanis', slug: 'sherwanis' },
                    },
                    {
                      _id: `efb-5-${section._id || sIdx}`,
                      name: 'Pure Handloom Silk Kurta Ensemble',
                      slug: 'rose-gold-handloom-kurta-set',
                      brand: 'Younora Festive',
                      rating: 4.7,
                      isNewArrival: true,
                      pricing: { sellingPrice: 1199900, mrp: 1599900 },
                      primaryImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80',
                      category: { name: 'Kurtas', slug: 'kurtas' },
                    },
                  ];

                  const validSecProducts = Array.isArray(section.products)
                    ? section.products.filter(Boolean)
                    : [];
                  const displayProducts =
                    validSecProducts.length > 0
                      ? validSecProducts
                      : featuredProducts.length > 0
                      ? featuredProducts
                      : newArrivals.length > 0
                      ? newArrivals
                      : curatedEditorialFallbackProducts;

                  // Render as luxury 3D Drag-to-Slide carousel if type is PRODUCT_CAROUSEL
                  if (secType === 'PRODUCT_CAROUSEL') {
                    return (
                      <FeaturedCarousel
                        key={section._id || sIdx}
                        products={displayProducts}
                        tag={section.content || 'OUR COLLECTION'}
                        title={section.title || 'Featured Products'}
                        subtitle={section.subtitle || 'Explore our most popular creations loved by customers.'}
                      />
                    );
                  }

                  return (
                    <section key={section._id || sIdx} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
                        <div>
                          {/* <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                            Curated Collection
                          </span> */}
                          <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
                            {section.title}
                          </h2>
                          {section.subtitle && (
                            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
                          )}
                        </div>
                        <Link
                          to="/products"
                          className="text-xs font-semibold text-slate-700 hover:text-[#B33924] flex items-center gap-1 mt-2 sm:mt-0"
                        >
                          <span>View All Silhouettes</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                        {displayProducts.length > 0 ? (
                          displayProducts.slice(0, 10).map((product) => (
                            <ProductCard key={product._id || product.id} product={product} />
                          ))
                        ) : (
                          <div className="col-span-full py-8 text-center text-xs text-slate-400">
                            New seasonal silhouettes arriving shortly.
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })}

    </div>
  );
}

export default HomePage;
