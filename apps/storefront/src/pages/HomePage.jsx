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
  ShoppingCart,
  Tag,
  Heart,
  Sparkles,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { useCart, setPendingAction } from '../context/CartContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { Button, Skeleton, formatPaise, useToast } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

export function HomePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();
  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load Home Data from API
  useEffect(() => {
    async function loadHomeData() {
      setIsLoading(true);
      try {
        const [bannersRes, homeRes, productsRes, menuRes] = await Promise.all([
          storefrontService.getBanners().catch(() => null),
          storefrontService.getHomePage().catch(() => null),
          storefrontService.listProducts({ limit: 15 }).catch(() => null),
          typeof storefrontService.getStoreMenu === 'function'
            ? storefrontService.getStoreMenu().catch(() => null)
            : Promise.resolve(null),
        ]);

        const rawBanners = bannersRes?.data || bannersRes || [];
        const homeData = homeRes?.data || homeRes || {};
        const homeBanners = Array.isArray(homeData.banners) ? homeData.banners : [];
        const mergedBanners = Array.isArray(rawBanners) && rawBanners.length > 0 ? rawBanners : homeBanners;
        setBanners(mergedBanners);

        const rawSections = homeData.homeSections || homeData.sections || [];
        setSections(Array.isArray(rawSections) ? rawSections : []);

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
    }
    loadHomeData();
  }, []);

  // Filter new arrivals by active category tab
  const filteredArrivals = React.useMemo(() => {
    if (activeTab === 'All') return newArrivals;
    return newArrivals.filter((p) => {
      const catName = (p.category?.name || p.audience?.name || '').toLowerCase();
      const tabLower = activeTab.toLowerCase();
      if (tabLower === 'women') return catName.includes('women') || catName.includes('dress') || catName.includes('top') || catName.includes('trouser') || catName.includes('anarkali') || catName.includes('saree') || catName.includes('suit');
      if (tabLower === 'men') return catName.includes('men') || catName.includes('shirt') || catName.includes('polo') || catName.includes('jacket') || catName.includes('sherwani') || catName.includes('kurta');
      if (tabLower === 'accessories') return catName.includes('access') || catName.includes('bag') || catName.includes('tote') || catName.includes('watch') || catName.includes('sneaker') || catName.includes('jutt');
      return true;
    });
  }, [newArrivals, activeTab]);

  // Featured Carousel Navigation
  const totalFeatured = featuredProducts.length || 1;
  const nextCarousel = () => setCarouselIndex((prev) => (prev + 1) % totalFeatured);
  const prevCarousel = () => setCarouselIndex((prev) => (prev - 1 + totalFeatured) % totalFeatured);

  // Default 6 Hero Slides when CRM banners are fewer than 5-6
  const defaultHeroSlides = [
    {
      id: '01',
      tag: 'TRENDING NOW',
      titleLine1: 'Discover Products',
      titleLine2: 'You’ll Love',
      subtitle: 'Shop the latest trending products curated for modern lifestyles.',
      link: '/products',
      image:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '02',
      tag: 'ROYAL HERITAGE',
      titleLine1: 'Handwoven Silk',
      titleLine2: '& Zari Couture',
      subtitle: 'Master-woven Banarasi sarees and heirloom Chanderi ensembles.',
      link: '/products?category=sarees',
      image:
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '03',
      tag: 'BRIDAL ATELIER',
      titleLine1: 'Bespoke Bridal',
      titleLine2: 'Lehenga Edit',
      subtitle: 'Handcrafted Zardozi embroidery tailored for timeless celebrations.',
      link: '/products?category=lehengas',
      image:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '04',
      tag: 'MODERN LUXURY',
      titleLine1: 'Artisanal Pure',
      titleLine2: 'Linen & Silk',
      subtitle: 'Elevated tailoring and pure natural fibers crafted for everyday luxury.',
      link: '/products',
      image:
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '05',
      tag: 'MENSWEAR EDIT',
      titleLine1: 'Contemporary',
      titleLine2: 'Royal Sherwanis',
      subtitle: 'Regal silhouettes, raw silk kurtas, and bespoke ceremonial jackets.',
      link: '/products?audience=men',
      image:
        'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: '06',
      tag: 'SIGNATURE COLLECTION',
      titleLine1: 'Understated',
      titleLine2: 'Festive Glamour',
      subtitle: 'Curated luxury pieces with verified FIFO batch lineage.',
      link: '/products',
      image:
        'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=80',
    },
  ];

  // Build 5-6 Hero Slides from CRM Home Page Banners (with fallback padding up to 6 slides)
  const heroSlides = React.useMemo(() => {
    const mappedFromCrm = banners.map((b, i) => {
      const rawTitle = (b.title || '').trim();
      const words = rawTitle.split(/\s+/);
      const mid = Math.ceil(words.length / 2);
      return {
        id: String(i + 1).padStart(2, '0'),
        tag: b.position === 'HERO_MAIN' ? 'TRENDING NOW' : (b.position || 'TRENDING NOW').replace(/_/g, ' '),
        titleLine1: words.length > 2 ? words.slice(0, mid).join(' ') : rawTitle || 'Discover Products',
        titleLine2: words.length > 2 ? words.slice(mid).join(' ') : 'You’ll Love',
        subtitle:
          b.subtitle || 'Shop the latest trending products curated for modern lifestyles.',
        link: b.link || b.linkUrl || '/products',
        image:
          b.image?.desktop?.url ||
          b.imageUrl ||
          defaultHeroSlides[i % defaultHeroSlides.length].image,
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
        image:
          p.colors?.[0]?.images?.[0]?.url ||
          (typeof p.media?.images?.[0] === 'string' ? p.media.images[0] : p.media?.images?.[0]?.url) ||
          p.primaryImage ||
          'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=300&q=80',
      }));
    }
    return [
      {
        name: 'Banarasi Silk Saree',
        slug: '',
        pricePaise: 1899900,
        image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Chanderi Anarkali',
        slug: '',
        pricePaise: 1499900,
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Zardozi Bridal Lehenga',
        slug: '',
        pricePaise: 3499900,
        image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=300&q=80',
      },
      {
        name: 'Royal Silk Kurta',
        slug: '',
        pricePaise: 999900,
        image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=300&q=80',
      },
    ];
  }, [featuredProducts, newArrivals]);

  // Display Categories for "Shop by Categories" section (with Vais Bucket photo support)
  const displayCategories = React.useMemo(() => {
    const fallbackCategories = [
      {
        _id: 'cat-sarees',
        name: 'Banarasi Sarees',
        slug: 'banarasi-sarees',
        image: { url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-lehengas',
        name: 'Bridal Lehengas',
        slug: 'bridal-lehengas',
        image: { url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-anarkali',
        name: 'Anarkali Suits',
        slug: 'anarkali-suits',
        image: { url: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-kurtas',
        name: 'Silk Kurta Sets',
        slug: 'silk-kurta-sets',
        image: { url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-sherwani',
        name: 'Royal Sherwanis',
        slug: 'royal-sherwanis',
        image: { url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=600&q=80' },
      },
      {
        _id: 'cat-accessories',
        name: 'Couture Accessories',
        slug: 'accessories',
        image: { url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80' },
      },
    ];

    if (categories.length > 0) {
      return categories.slice(0, 6).map((c, idx) => ({
        _id: c._id || c.slug || idx,
        name: c.name,
        slug: c.slug || c._id,
        imageUrl:
          c.image?.url ||
          (typeof c.image === 'string' ? c.image : '') ||
          fallbackCategories[idx % fallbackCategories.length].image.url,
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
    <div className="space-y-12 sm:space-y-16 pb-20 bg-white">
      <Seo
        title="Own Your Signature Style | Younora Haute Couture"
        description="Timeless pieces. Modern silhouettes. Made for the way you live. Explore our new season arrivals and verified batch lineage."
        canonicalUrl="/"
      />

      {/* 1. Hero Section (Matching Reference Image with 5-6 CRM Banners Infinite Carousel) */}
      <section
        className="w-full bg-gradient-to-r from-[#F9F9F9] via-[#F4F4F4] to-[#EFEFEF] overflow-hidden relative"
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center">
            {/* Left Column: Typography, Dual CTAs & Customer Social Proof */}
            <div className="lg:col-span-5 space-y-5 z-10 pb-8 lg:pb-12">
              <span className="block text-[11px] uppercase tracking-[0.2em] font-bold text-[#E84E1B]">
                {currentHero.tag}
              </span>

              <h1 className="font-sans font-extrabold text-4xl sm:text-5xl lg:text-[54px] text-slate-950 tracking-tight leading-[1.08]">
                {currentHero.titleLine1} <br />
                {currentHero.titleLine2}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 font-normal leading-relaxed max-w-md">
                {currentHero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to={currentHero.link || '/products'}>
                  <Button className="bg-[#E84E1B] hover:bg-[#D14112] text-white px-6 py-3 rounded-lg text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-all">
                    <span>Shop Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link to="/products">
                  <Button
                    variant="outline"
                    className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 px-6 py-3 rounded-lg text-xs font-semibold transition-all"
                  >
                    Explore Collection
                  </Button>
                </Link>
              </div>

              {/* Social Proof Customer Avatars (Matching Reference Image) */}
              <div className="pt-4 flex items-center gap-3">
                <div className="flex -space-x-2 overflow-hidden">
                  <img
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
                    alt="Customer avatar"
                  />
                  <img
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80"
                    alt="Customer avatar"
                  />
                  <img
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=120&q=80"
                    alt="Customer avatar"
                  />
                  <img
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                    src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=120&q=80"
                    alt="Customer avatar"
                  />
                </div>
                <p className="text-xs font-medium text-slate-600">
                  Loved by <span className="font-bold text-slate-900">50,000+</span> customers worldwide
                </p>
              </div>
            </div>

            {/* Right Column: Seamless Hero Photo & Floating Product Cards (No outer box around hero image) */}
            <div className="lg:col-span-7 relative flex items-end justify-center min-h-[400px] sm:min-h-[480px]">
              {/* Organic Coral/Orange Studio Chair Shape Behind Hero Photo (Matching Reference Image) */}
              <div className="w-[300px] h-[240px] sm:w-[460px] sm:h-[310px] rounded-[120px] bg-gradient-to-br from-[#F05A36] via-[#E13D1D] to-[#B8280E] shadow-2xl transform -rotate-12 translate-y-6 pointer-events-none absolute bottom-4 z-0" />

              {/* Main Hero Image (No enclosing card/border div) */}
              <img
                key={currentHero.image}
                src={currentHero.image}
                alt={currentHero.titleLine1}
                className="relative z-10 w-72 sm:w-96 lg:w-[430px] h-[380px] sm:h-[460px] object-cover object-top rounded-t-[140px] transition-all duration-700 select-none"
              />

              {/* Floating Card 1: Top Left */}
              {heroFloatingProducts[0] && (
                <Link
                  to={heroFloatingProducts[0].slug ? `/products/${heroFloatingProducts[0].slug}` : '/products'}
                  className="hidden sm:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute top-6 left-2 lg:left-6 z-20 hover:-translate-y-1 transition-transform"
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
                  className="hidden sm:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute bottom-16 left-0 lg:left-2 z-20 hover:-translate-y-1 transition-transform"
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
                  className="hidden sm:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute top-10 right-2 lg:right-6 z-20 hover:-translate-y-1 transition-transform"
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
                  className="hidden sm:flex flex-col bg-white rounded-2xl p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.08)] w-[142px] absolute bottom-6 right-2 lg:right-6 z-20 hover:-translate-y-1 transition-transform"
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

              {/* Minimal Carousel Dots (Matching Reference Image) */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-30">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id || idx}
                    type="button"
                    onClick={() => setHeroSlideIdx(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`w-2.5 h-2.5 rounded-full transition-all shadow-xs ${
                      idx === heroSlideIdx % heroSlides.length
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

      {/* 2. Trust Pillars Stripe (Exact Match to Reference Image) */}
      <section className="w-full border-b border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Truck className="w-5 h-5 stroke-[1.75]" />
              <span className="w-2 h-2 rounded-full bg-[#E84E1B] absolute bottom-1.5 right-1.5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">Free Shipping</h4>
              <p className="text-[11px] text-slate-500">On orders over ₹5,000</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Shield className="w-5 h-5 stroke-[1.75]" />
              <span className="w-2 h-2 rounded-full bg-[#E84E1B] absolute bottom-1.5 right-1.5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">Secure Payments</h4>
              <p className="text-[11px] text-slate-500">100% secure checkout</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <RotateCcw className="w-5 h-5 stroke-[1.75]" />
              <span className="w-2 h-2 rounded-full bg-[#E84E1B] absolute bottom-1.5 right-1.5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">Easy Returns</h4>
              <p className="text-[11px] text-slate-500">30-day return policy</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 text-slate-900 shrink-0">
              <Headphones className="w-5 h-5 stroke-[1.75]" />
              <span className="w-2 h-2 rounded-full bg-[#E84E1B] absolute bottom-1.5 right-1.5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">24/7 Support</h4>
              <p className="text-[11px] text-slate-500">Always here to help</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Shop by Categories (Exact Match to Reference Image, using Vais Bucket category photos) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-sans font-bold text-xl sm:text-2xl text-slate-900">
            Shop by Categories
          </h2>
          <Link
            to="/products"
            className="text-xs font-semibold text-slate-600 hover:text-[#E84E1B] flex items-center gap-1 transition-colors"
          >
            <span>View All Categories</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
          {displayCategories.map((cat) => (
            <Link
              key={cat._id}
              to={`/products?category=${cat.slug || cat._id}`}
              className="group bg-[#F7F7F7] hover:bg-white rounded-2xl p-2.5 border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-200 mb-3">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="px-1 pb-1">
                <h3 className="font-sans font-bold text-sm text-slate-900 truncate">
                  {cat.name}
                </h3>
                <div className="flex items-center justify-between text-[11px] text-slate-500 group-hover:text-[#E84E1B] mt-0.5 transition-colors">
                  <span>Shop Now</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. "New Arrivals" Section (Exact Match to Reference Image 2: 5 Columns Grid) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-8">
            <h2 className="font-sans font-bold text-2xl text-slate-900">
              New Arrivals
            </h2>

            {/* Category Filter Tabs (Matching Reference Image 2: All with terracotta highlight) */}
            <div className="flex items-center gap-5">
              {['All', 'Women', 'Men', 'Accessories'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`text-sm font-medium transition-colors ${
                    activeTab === tab
                      ? 'text-[#B33924] font-bold border-b-2 border-[#B33924] pb-0.5'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/products"
            className="border border-slate-200 hover:border-slate-400 rounded-md px-3.5 py-1 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors self-end sm:self-auto"
          >
            <span>VIEW ALL</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-[#FDF7F2] border border-[#F0E4D8] p-8 sm:p-10 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Offer & Button */}
            <div className="lg:col-span-5 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#B33924] flex items-center gap-1.5">
                <Tag className="w-4 h-4" />
                Special Offer
              </span>
              <h3 className="font-sans font-bold text-2xl sm:text-3xl text-slate-900 leading-snug">
                Get 15% Off <br className="hidden sm:inline" />
                On Your First Order!
              </h3>
              <div>
                <Link to="/products">
                  <Button className="bg-[#B33924] hover:bg-[#992E1C] text-white px-6 py-2.5 rounded-md text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-xs transition-all">
                    <span>CLAIM OFFER</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Middle: 3 Steps (Shop -> Add to Cart -> Discount) */}
            <div className="lg:col-span-5 flex items-center justify-between text-center gap-2">
              <div className="flex flex-col items-center space-y-1">
                <div className="w-10 h-10 rounded-full bg-white shadow-2xs border border-[#F0E4D8] flex items-center justify-center text-[#B33924]">
                  <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
                </div>
                <p className="text-xs font-bold text-slate-800">Shop</p>
                <p className="text-[10px] text-slate-500">Your Favorites</p>
              </div>

              <span className="text-slate-300 font-light">&rarr;</span>

              <div className="flex flex-col items-center space-y-1">
                <div className="w-10 h-10 rounded-full bg-white shadow-2xs border border-[#F0E4D8] flex items-center justify-center text-[#B33924]">
                  <ShoppingCart className="w-5 h-5 stroke-[1.75]" />
                </div>
                <p className="text-xs font-bold text-slate-800">Add to Cart</p>
                <p className="text-[10px] text-slate-500">Easily</p>
              </div>

              <span className="text-slate-300 font-light">&rarr;</span>

              <div className="flex flex-col items-center space-y-1">
                <div className="w-10 h-10 rounded-full bg-white shadow-2xs border border-[#F0E4D8] flex items-center justify-center text-[#B33924]">
                  <Tag className="w-5 h-5 stroke-[1.75]" />
                </div>
                <p className="text-xs font-bold text-slate-800">Get Discount</p>
                <p className="text-[10px] text-slate-500">On Checkout</p>
              </div>
            </div>

            {/* Right: Scalloped 15% OFF Badge */}
            <div className="lg:col-span-2 flex justify-center lg:justify-end">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#B33924] text-white flex flex-col items-center justify-center shadow-lg border-4 border-white transform rotate-6">
                <span className="font-serif font-black text-2xl sm:text-3xl leading-none">15%</span>
                <span className="font-sans font-bold text-xs uppercase tracking-widest mt-0.5">OFF</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Featured Products Section & Floating 3D Luxury Carousel (Exact Match to Reference Image 2) */}
      <section className="w-full bg-[#FAF6F1] py-14 sm:py-20 border-y border-[#EDE8DF]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Section Header */}
          <div className="text-center max-w-xl mx-auto space-y-1.5">
            <span className="text-[11px] font-sans font-bold uppercase tracking-[0.25em] text-[#8C6D58]">
              OUR COLLECTION
            </span>
            <h2 className="font-serif font-medium text-3xl sm:text-4xl text-[#2B231F]">
              Featured Products
            </h2>
            <p className="text-xs sm:text-sm text-[#7D746D]">
              Explore our most popular items loved by customers
            </p>
          </div>

          {/* Carousel Track */}
          <div className="relative max-w-6xl mx-auto">
            {featuredProducts.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevCarousel}
                  className="absolute -left-3 sm:-left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white shadow-md border border-slate-100 flex items-center justify-center text-slate-700 hover:text-[#8C6D58] hover:scale-105 transition-all focus:outline-none"
                  aria-label="Previous product"
                >
                  <ChevronLeft className="w-5 h-5 stroke-[2]" />
                </button>
                <button
                  type="button"
                  onClick={nextCarousel}
                  className="absolute -right-3 sm:-right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white shadow-md border border-slate-100 flex items-center justify-center text-slate-700 hover:text-[#8C6D58] hover:scale-105 transition-all focus:outline-none"
                  aria-label="Next product"
                >
                  <ChevronRight className="w-5 h-5 stroke-[2]" />
                </button>
              </>
            )}

            {/* 5-Card Perspective Grid matching Reference Image 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5 items-center">
              {(featuredProducts.length >= 5
                ? featuredProducts.slice(carouselIndex, carouselIndex + 5).concat(
                    featuredProducts.slice(
                      0,
                      Math.max(0, carouselIndex + 5 - featuredProducts.length)
                    )
                  )
                : featuredProducts
              ).slice(0, 5).map((prod, idx) => {
                const isCenter = idx === 2;
                const pPrice = prod.pricing?.sellingPrice ?? prod.priceRange?.minSelling ?? 0;
                const pImg =
                  prod.colors?.[0]?.images?.[0]?.url ||
                  prod.media?.images?.[0] ||
                  prod.primaryImage ||
                  '/placeholder-garment.jpg';

                const badgeLabel = isCenter
                  ? 'BEST SELLER'
                  : idx === 1
                  ? 'TRENDING'
                  : idx === 3
                  ? 'POPULAR'
                  : 'NEW';

                return (
                  <div
                    key={prod._id || prod.id || idx}
                    className={`bg-white rounded-3xl p-5 flex flex-col justify-between transition-all duration-300 ${
                      isCenter
                        ? 'border border-[#E8DFD5] shadow-xl scale-105 z-10 py-6'
                        : 'border border-[#F0EAE1] shadow-2xs hover:shadow-md opacity-95 hover:opacity-100'
                    }`}
                  >
                    <div>
                      {/* Card Top: Badge & Heart Wishlist */}
                      <div className="flex items-center justify-between mb-3">
                        <span className="px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#F3EDE6] text-[#8C6D58] rounded-md">
                          {badgeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!isAuthenticated) {
                              setPendingAction({
                                type: 'wishlist',
                                product: prod,
                                redirectTo: '/',
                              });
                              toast.info('Please sign in or register to save items to your wishlist.');
                              navigate('/login?redirect=/');
                              return;
                            }
                            toggleWishlist(prod);
                          }}
                          className={`p-1 transition-colors focus:outline-none ${
                            isInWishlist(prod._id || prod.id)
                              ? 'text-[#C05638]'
                              : 'text-slate-400 hover:text-[#8C6D58]'
                          }`}
                          aria-label="Wishlist"
                        >
                          <Heart
                            className={`w-4 h-4 stroke-[1.75] ${
                              isInWishlist(prod._id || prod.id) ? 'fill-[#C05638] text-[#C05638]' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {/* Product Image */}
                      <Link
                        to={`/products/${prod.slug}`}
                        className="block aspect-square w-full rounded-2xl overflow-hidden bg-[#FAF7F2] mb-3 flex items-center justify-center p-2"
                      >
                        <img
                          src={pImg}
                          alt={prod.name || prod.title}
                          className="w-full h-full object-contain transition-transform duration-500 hover:scale-105"
                        />
                      </Link>

                      {/* Small Dots under Center Image (Matching Image 2) */}
                      {isCenter && (
                        <div className="flex justify-center items-center gap-1.5 mb-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D58]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                        </div>
                      )}

                      {/* Product Title & Subtext */}
                      <Link to={`/products/${prod.slug}`}>
                        <h4
                          className={`font-serif font-bold text-[#2B231F] line-clamp-1 hover:text-[#8C6D58] transition-colors ${
                            isCenter ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'
                          }`}
                        >
                          {prod.name || prod.title}
                        </h4>
                      </Link>

                      <p className="text-[11px] text-[#7D746D] line-clamp-2 mt-1 leading-snug">
                        {prod.description || 'Understated luxury crafted with master precision.'}
                      </p>

                      {/* Star Rating */}
                      <div className="flex items-center gap-1 text-[11px] text-amber-500 font-medium mt-2">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-[#2B231F] font-semibold">4.8</span>
                        <span className="text-slate-400 font-normal">
                          ({prod.rating?.count || 120})
                        </span>
                      </div>
                    </div>

                    {/* Price and Cart Action */}
                    {isCenter ? (
                      <div className="pt-4 border-t border-[#F0EAE1] mt-4 space-y-3">
                        <span className="block font-bold text-base text-[#2B231F]">
                          {formatPaise(pPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isAuthenticated) {
                              setPendingAction({
                                type: 'add_to_cart',
                                product: prod,
                                variant: null,
                                qty: 1,
                                redirectTo: '/cart',
                              });
                              toast.info('Please sign in or register to add items to your cart.');
                              navigate('/login?redirect=/cart');
                              return;
                            }
                            addToCart(prod, null, 1);
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#A68A72] hover:bg-[#8C6D58] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Add to Cart</span>
                        </button>
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-[#F0EAE1] flex items-center justify-between mt-3">
                        <span className="font-bold text-xs sm:text-sm text-[#2B231F]">
                          {formatPaise(pPrice)}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            if (!isAuthenticated) {
                              setPendingAction({
                                type: 'add_to_cart',
                                product: prod,
                                variant: null,
                                qty: 1,
                                redirectTo: '/cart',
                              });
                              toast.info('Please sign in or register to add items to your cart.');
                              navigate('/login?redirect=/cart');
                              return;
                            }
                            addToCart(prod, null, 1);
                          }}
                          className="w-8 h-8 rounded-full bg-[#F3EDE6] text-[#8C6D58] hover:bg-[#8C6D58] hover:text-white flex items-center justify-center transition-colors"
                          aria-label="Add to Cart"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination Dots (Matching Image 2) */}
            <div className="flex justify-center items-center gap-2 mt-8">
              {Array.from({ length: 5 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCarouselIndex(i)}
                  className={`transition-all rounded-full ${
                    carouselIndex === i
                      ? 'w-2.5 h-2.5 bg-[#8C6D58] ring-2 ring-[#8C6D58]/30'
                      : 'w-2 h-2 bg-slate-300 hover:bg-slate-400'
                  }`}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Dynamic CMS Sections (Handled Dynamically by Section Module Type) */}
      {sections.length > 0 &&
        sections.map((section) => (
          <DynamicSection
            key={section._id || section.id}
            section={section}
            displayCategories={displayCategories}
            banners={banners}
          />
        ))}

      {/* 8. FIFO Authenticity Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#001244] text-white rounded-2xl p-8 sm:p-12 relative overflow-hidden border border-[#D4AF37]/40 shadow-xl">
          <div className="relative z-10 max-w-xl space-y-4">
            <span className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-widest bg-[#D4AF37] text-[#001244] rounded-full inline-block">
              §11 FIFO Authenticity Standard
            </span>

            <h3 className="font-serif font-bold text-2xl sm:text-4xl text-white tracking-wide">
              Certified Indian Haute Couture & Artisan Lineage
            </h3>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-light">
              Every Younora creation carries an authentic batch code ensuring 100% genuine mulberry silks, pure zari handweaves, and certified artisan provenance.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link to="/products">
                <Button
                  className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-serif font-bold px-6 py-2.5 text-xs hover:brightness-105 shadow-md flex items-center gap-2 rounded-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Explore Haute Couture Collections</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ================= DYNAMIC SECTION RENDERERS =================

function BestSellersSection({ section }) {
  const prods = Array.isArray(section.products) ? section.products : [];
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-amber-950/10 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.22em] font-mono font-bold text-amber-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            Atelier Best Sellers
          </span>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 mt-1">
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
          <span>View All Best Sellers</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
        {prods.length > 0 ? (
          prods.slice(0, 10).map((product) => (
            <ProductCard key={product._id || product.id} product={product} badge="BEST SELLER" />
          ))
        ) : (
          <div className="col-span-full py-8 text-center text-xs text-slate-400">
            Top silhouettes being updated for this curation.
          </div>
        )}
      </div>
    </section>
  );
}

function ProductCarouselSection({ section }) {
  const scrollRef = React.useRef(null);
  const prods = Array.isArray(section.products) ? section.products : [];

  const handleScroll = (dir) => {
    if (scrollRef.current) {
      const offset = dir === 'left' ? -320 : 320;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-end justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#8C6D58]">
            Curated Showcase
          </span>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 mt-1">
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleScroll('left')}
            className="w-8 h-8 rounded-full border border-slate-200 hover:border-slate-400 flex items-center justify-center text-slate-700 hover:text-slate-950 transition-colors"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleScroll('right')}
            className="w-8 h-8 rounded-full border border-slate-200 hover:border-slate-400 flex items-center justify-center text-slate-700 hover:text-slate-950 transition-colors"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto pb-4 pt-1 scroll-smooth snap-x snap-mandatory"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {prods.length > 0 ? (
          prods.map((product) => (
            <div
              key={product._id || product.id}
              className="w-48 sm:w-56 md:w-60 shrink-0 snap-start"
            >
              <ProductCard product={product} />
            </div>
          ))
        ) : (
          <div className="w-full py-8 text-center text-xs text-slate-400">
            Showcase silhouettes arriving shortly.
          </div>
        )}
      </div>
    </section>
  );
}

function EditorialGridSection({ section }) {
  const prods = Array.isArray(section.products) ? section.products : [];
  const leadProduct = prods[0];
  const sideProducts = prods.slice(1, 5);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#B33924]">
            Haute Couture Spotlight
          </span>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 mt-1">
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
          <span>Explore All Creations</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {leadProduct && (
          <div className="lg:col-span-5 bg-[#FAF6F1] rounded-3xl p-6 sm:p-8 flex flex-col justify-between border border-[#EDE4D8] relative overflow-hidden">
            <div>
              <span className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-[#8C6D58] text-white rounded-md inline-block mb-3">
                Curator's Centerpiece
              </span>
              <h3 className="font-serif font-bold text-2xl sm:text-3xl text-[#2B231F] leading-tight">
                {leadProduct.name}
              </h3>
              <p className="text-xs text-[#7D746D] mt-2 line-clamp-3">
                {leadProduct.description || 'Artisanal handcraft created by master heritage weavers.'}
              </p>
            </div>

            <div className="my-6 aspect-[4/5] rounded-2xl overflow-hidden bg-white shadow-md">
              <img
                src={
                  leadProduct.colors?.[0]?.images?.[0]?.url ||
                  leadProduct.primaryImage ||
                  '/placeholder-garment.jpg'
                }
                alt={leadProduct.name}
                className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#E8DFD5]">
              <span className="font-serif font-bold text-lg text-[#2B231F]">
                {formatPaise(leadProduct.pricing?.sellingPrice || leadProduct.priceRange?.minSelling || 0)}
              </span>
              <Link to={`/products/${leadProduct.slug}`}>
                <Button className="bg-[#8C6D58] hover:bg-[#735845] text-white text-xs px-4 py-2 rounded-lg">
                  View Silhouette
                </Button>
              </Link>
            </div>
          </div>
        )}

        <div className={`grid grid-cols-2 gap-4 ${leadProduct ? 'lg:col-span-7' : 'lg:col-span-12 sm:grid-cols-4'}`}>
          {sideProducts.map((p) => (
            <ProductCard key={p._id || p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  );
}

function BannerGridSection({ section }) {
  const banners = Array.isArray(section.banners) && section.banners.length > 0
    ? section.banners
    : [
        {
          _id: 'b1',
          title: 'Royal Banarasi & Zari Edit',
          subtitle: 'Hand-woven pure mulberry silk sarees from master weavers of Varanasi',
          link: '/products?category=sarees',
          image: { desktop: { url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' } },
        },
        {
          _id: 'b2',
          title: 'Artisanal Festive Lehengas',
          subtitle: 'Intricate zardozi embroidery handcrafted for unforgettable celebrations',
          link: '/products?category=lehengas',
          image: { desktop: { url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80' } },
        },
      ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
      {section.title && (
        <div className="border-b border-slate-100 pb-3">
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#B33924]">
            Promotional Curation
          </span>
          <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          )}
        </div>
      )}

      <div className={`grid gap-5 ${banners.length >= 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
        {banners.map((b, idx) => {
          const imgUrl = b.image?.desktop?.url || b.imageUrl || b.image?.url;
          return (
            <Link
              key={b._id || idx}
              to={b.link || '/products'}
              className="group relative rounded-3xl overflow-hidden aspect-[16/9] md:aspect-[7/4] block shadow-md hover:shadow-xl transition-all"
            >
              <img
                src={imgUrl}
                alt={b.title || ''}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#E5C05B] font-bold">
                  Exclusive Edit
                </span>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-white mt-1">
                  {b.title}
                </h3>
                {b.subtitle && (
                  <p className="text-xs text-slate-200 mt-1 line-clamp-2 font-light">
                    {b.subtitle}
                  </p>
                )}
                <div className="pt-3 flex items-center gap-1.5 text-xs font-semibold text-[#E5C05B] group-hover:translate-x-1 transition-transform">
                  <span>Explore Edit</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function FeaturedCategoriesSection({ section, fallbackCategories }) {
  const cats = Array.isArray(section.categories) && section.categories.length > 0
    ? section.categories
    : fallbackCategories;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#8C6D58]">
            Explore By Craft
          </span>
          <h2 className="font-serif font-bold text-2xl text-slate-900 mt-1">
            {section.title || 'Featured Categories'}
          </h2>
          {section.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          )}
        </div>
        <Link
          to="/products"
          className="text-xs font-semibold text-slate-600 hover:text-[#B33924] flex items-center gap-1"
        >
          <span>All Categories</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
        {cats.map((c, idx) => {
          const imgUrl = c.image?.url || (typeof c.image === 'string' ? c.image : '') || c.imageUrl;
          return (
            <Link
              key={c._id || idx}
              to={`/products?category=${c.slug || c._id}`}
              className="group bg-[#FBF9F6] hover:bg-white rounded-2xl p-2.5 border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-200 mb-3">
                <img
                  src={imgUrl}
                  alt={c.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="px-1 pb-1">
                <h3 className="font-serif font-bold text-sm text-slate-900 truncate">
                  {c.name}
                </h3>
                <div className="flex items-center justify-between text-[11px] text-[#8C6D58] mt-0.5">
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function TextBlockSection({ section }) {
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-center space-y-4">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF6F1] text-[#8C6D58] text-[10px] font-mono uppercase tracking-[0.2em] border border-[#E8DFD5]">
        <Sparkles className="w-3 h-3 text-[#8C6D58]" />
        Artisan Manifesto
      </div>
      <h2 className="font-serif font-bold text-3xl sm:text-4xl text-slate-900 tracking-wide leading-tight">
        {section.title}
      </h2>
      <div className="w-12 h-0.5 bg-[#D4AF37] mx-auto my-3" />
      <p className="font-serif italic text-base sm:text-lg text-slate-700 leading-relaxed">
        "{section.content || section.subtitle || 'Every weave is a conversation between ancient craftsmanship and contemporary royal silhouettes.'}"
      </p>
    </section>
  );
}

function NewArrivalsSection({ section }) {
  const prods = Array.isArray(section.products) ? section.products : [];
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#E84E1B]">
            New Artisanal Arrivals
          </span>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 mt-1">
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          )}
        </div>
        <Link
          to="/products"
          className="text-xs font-semibold text-slate-700 hover:text-[#E84E1B] flex items-center gap-1 mt-2 sm:mt-0"
        >
          <span>View All Silhouettes</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
        {prods.length > 0 ? (
          prods.slice(0, 10).map((product) => (
            <ProductCard key={product._id || product.id} product={product} badge="NEW" />
          ))
        ) : (
          <div className="col-span-full py-8 text-center text-xs text-slate-400">
            Fresh seasonal silhouettes arriving soon.
          </div>
        )}
      </div>
    </section>
  );
}

function FeaturedCollectionSection({ section }) {
  const prods = Array.isArray(section.products) ? section.products : [];
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
            Curated Collection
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
          <span>View All Silhouettes</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
        {prods.length > 0 ? (
          prods.slice(0, 10).map((product) => (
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
}

function HeroCarouselSection({ section, banners }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const slides = Array.isArray(section.banners) && section.banners.length > 0
    ? section.banners
    : Array.isArray(banners) && banners.length > 0
    ? banners
    : [
        {
          _id: 'hero-1',
          title: section.title || 'Royal Atelier Haute Couture',
          subtitle: section.subtitle || 'Heirloom weaves and hand-embroidered Zardozi ensembles for timeless celebrations.',
          link: '/products',
          image: { desktop: { url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80' } },
        },
        {
          _id: 'hero-2',
          title: 'Handcrafted Banarasi Silk Edit',
          subtitle: 'Certified pure mulberry silk handwoven by master artisans of Varanasi.',
          link: '/products?category=sarees',
          image: { desktop: { url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1600&q=80' } },
        },
      ];

  const currentSlide = slides[activeIdx % slides.length];
  const imgUrl =
    currentSlide?.image?.desktop?.url ||
    currentSlide?.imageUrl ||
    currentSlide?.image?.url ||
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="relative rounded-3xl overflow-hidden aspect-[16/9] sm:aspect-[21/9] bg-slate-950 shadow-xl group">
        <img
          src={imgUrl}
          alt={currentSlide?.title || section.title}
          className="w-full h-full object-cover opacity-80 group-hover:scale-102 transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/60 to-transparent flex flex-col justify-center p-8 sm:p-14 text-white">
          <div className="max-w-xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.25em] font-bold bg-[#D4AF37]/20 text-[#E5C05B] border border-[#D4AF37]/40">
              <Sparkles className="w-3 h-3 text-[#E5C05B]" />
              Hero Atelier Showcase
            </span>
            <h2 className="font-serif font-bold text-2xl sm:text-4xl lg:text-5xl text-white leading-tight">
              {currentSlide?.title || section.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 font-light max-w-lg">
              {currentSlide?.subtitle || section.subtitle || 'Timeless Indian haute couture crafted with master precision.'}
            </p>
            <div className="pt-2 flex items-center gap-3">
              <Link to={currentSlide?.link || '/products'}>
                <Button className="bg-[#D4AF37] hover:bg-[#B27D31] text-slate-950 text-xs font-bold px-6 py-2.5 rounded-lg shadow-md flex items-center gap-2">
                  <span>Explore Collection</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {slides.length > 1 && (
          <div className="absolute bottom-5 right-6 flex items-center gap-2 z-20">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveIdx(i)}
                className={`transition-all rounded-full ${
                  activeIdx % slides.length === i
                    ? 'w-6 h-2 bg-[#D4AF37]'
                    : 'w-2 h-2 bg-white/60 hover:bg-white'
                }`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function DynamicSection({ section, displayCategories, banners }) {
  switch (section.type) {
    case 'HERO_CAROUSEL':
      return <HeroCarouselSection section={section} banners={banners} />;
    case 'BEST_SELLERS':
      return <BestSellersSection section={section} />;
    case 'PRODUCT_CAROUSEL':
      return <ProductCarouselSection section={section} />;
    case 'EDITORIAL_GRID':
      return <EditorialGridSection section={section} />;
    case 'BANNER_GRID':
    case 'GRID_BANNER':
      return <BannerGridSection section={section} />;
    case 'FEATURED_CATEGORIES':
      return <FeaturedCategoriesSection section={section} fallbackCategories={displayCategories} />;
    case 'TEXT_BLOCK':
      return <TextBlockSection section={section} />;
    case 'NEW_ARRIVALS':
      return <NewArrivalsSection section={section} />;
    case 'FEATURED_COLLECTION':
    case 'PRODUCT_GRID':
    default:
      return <FeaturedCollectionSection section={section} />;
  }
}

export default HomePage;
