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
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Load Home Data from API
  useEffect(() => {
    async function loadHomeData() {
      setIsLoading(true);
      try {
        const [bannersRes, homeRes, productsRes] = await Promise.all([
          storefrontService.getBanners().catch(() => null),
          storefrontService.getHomePage().catch(() => null),
          storefrontService.listProducts({ limit: 15 }).catch(() => null),
        ]);

        const rawBanners = bannersRes?.data || bannersRes || [];
        setBanners(Array.isArray(rawBanners) ? rawBanners : []);

        const homeData = homeRes?.data || homeRes || {};
        const rawSections = homeData.homeSections || homeData.sections || [];
        setSections(Array.isArray(rawSections) ? rawSections : []);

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

  // Hero Models Slides (Matching Reference Image 2)
  const heroSlides =
    banners.length > 0
      ? banners.map((b, i) => ({
          id: `0${i + 1}`,
          tag: 'NEW SEASON 2024',
          titleLine1: 'Own Your',
          titleLine2: 'Signature Style',
          subtitle: b.subtitle || 'Timeless pieces. Modern silhouettes. Made for the way you live.',
          image:
            b.image?.desktop?.url ||
            b.imageUrl ||
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
        }))
      : [
          {
            id: '01',
            tag: 'NEW SEASON 2024',
            titleLine1: 'Own Your',
            titleLine2: 'Signature Style',
            subtitle: 'Timeless pieces. Modern silhouettes. Made for the way you live.',
            image:
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
          },
          {
            id: '02',
            tag: 'SPRING EDIT 2024',
            titleLine1: 'Artisanal Pure',
            titleLine2: 'Linen & Silk',
            subtitle: 'Elevated tailoring. Pure natural fibers. Crafted for everyday luxury.',
            image:
              'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80',
          },
          {
            id: '03',
            tag: 'BESPOKE MENSWEAR',
            titleLine1: 'Contemporary',
            titleLine2: 'Urban Silhouette',
            subtitle: 'Relaxed linen shirts, utility jackets, and tailored trousers.',
            image:
              'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=1200&q=80',
          },
          {
            id: '04',
            tag: 'CHIC ESSENTIALS',
            titleLine1: 'Understated',
            titleLine2: 'Luxury Pieces',
            subtitle: 'Full-grain Italian leather totes and minimal gold-accented watches.',
            image:
              'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1200&q=80',
          },
        ];

  const currentHero = heroSlides[heroSlideIdx] || heroSlides[0];

  return (
    <div className="space-y-12 sm:space-y-16 pb-20 bg-white">
      <Seo
        title="Own Your Signature Style | Younora Haute Couture"
        description="Timeless pieces. Modern silhouettes. Made for the way you live. Explore our new season arrivals and verified batch lineage."
        canonicalUrl="/"
      />

      {/* 1. Hero Section (Exact Match to Reference Image 2: Luxora Architecture) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Typography, CTA & Social Proof */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-5">
            <span className="block text-xs uppercase tracking-widest font-semibold text-[#B33924]">
              {currentHero.tag}
            </span>

            <h1 className="font-sans font-bold text-4xl sm:text-5xl lg:text-6xl text-[#1E1E1E] tracking-tight leading-[1.08]">
              {currentHero.titleLine1} <br />
              {currentHero.titleLine2}
            </h1>

            <p className="text-sm sm:text-base text-slate-500 font-normal leading-relaxed max-w-sm">
              {currentHero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/products">
                <Button className="bg-[#B33924] hover:bg-[#992E1C] text-white px-7 py-3 rounded-md text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-sm transition-all">
                  <span>EXPLORE NOW</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            {/* Social Proof Customer Badge (Exact match to Image 2) */}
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
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">20K+ Happy Customers</p>
                <div className="flex items-center gap-1 text-[11px] text-amber-500 font-semibold">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                  <span className="text-slate-500 font-medium ml-1">4.8</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Organic Arch Portrait with Slide Indicators (Exact match to Image 2) */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end items-center relative">
            {/* The Arch Frame */}
            <div className="relative w-full max-w-[390px] aspect-[4/5] rounded-t-[190px] rounded-b-[40px] bg-[#EFE8DF] overflow-hidden flex items-end justify-center">
              <img
                src={currentHero.image}
                alt={currentHero.titleLine1}
                className="w-full h-full object-cover object-top transition-all duration-700 hover:scale-105"
              />
            </div>

            {/* Slide Index Indicators (01, 02, 03, 04) to the right */}
            <div className="hidden sm:flex flex-col gap-5 pl-4 text-xs font-mono">
              {heroSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  onClick={() => setHeroSlideIdx(idx)}
                  className={`transition-all duration-200 flex items-center gap-2 ${
                    idx === heroSlideIdx
                      ? 'text-slate-900 font-bold text-sm'
                      : 'text-slate-300 hover:text-slate-500'
                  }`}
                >
                  <span>{slide.id}</span>
                  {idx === heroSlideIdx && <span className="w-3 h-0.5 bg-slate-900" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust Pillars Bar (Exact Match to Reference Image 2: Minimalist Clean Stroke Icons) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-slate-200/80 rounded-2xl py-5 px-6 sm:px-8 shadow-xs grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3">
            <Truck className="w-6 h-6 text-[#B33924] shrink-0 stroke-[1.75]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">Free Shipping</h4>
              <p className="text-[11px] text-slate-500">On orders over ₹5,000</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <RotateCcw className="w-6 h-6 text-[#B33924] shrink-0 stroke-[1.75]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">Easy Returns</h4>
              <p className="text-[11px] text-slate-500">Within 30 days</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-[#B33924] shrink-0 stroke-[1.75]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">Secure Payments</h4>
              <p className="text-[11px] text-slate-500">100% protected</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Headphones className="w-6 h-6 text-[#B33924] shrink-0 stroke-[1.75]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">24/7 Support</h4>
              <p className="text-[11px] text-slate-500">We're here to help</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curated Category Editorial Mosaic (Exact Match to Reference Image 2: 5 Tiles) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
          {/* Left Tall Tile: Summer Vibes */}
          <Link
            to="/products?category=women-collection"
            className="group relative md:col-span-5 h-[380px] md:h-[440px] rounded-2xl overflow-hidden bg-[#F5EFEB] block shadow-xs"
          >
            <img
              src="https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80"
              alt="Summer Vibes"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            {/* Top-left text content overlay */}
            <div className="absolute top-6 left-6 z-10 max-w-[80%]">
              <h3 className="font-sans font-bold text-2xl sm:text-3xl text-slate-900">
                Summer Vibes
              </h3>
              <p className="text-xs text-slate-700 mt-1">Fresh styles for sunny days</p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 mt-4 group-hover:translate-x-1 transition-transform">
                <span>SHOP NOW</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>

          {/* Right 4 Tiles (2x2 Grid) */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {/* Tile 1: Chic Accessories (Green Handbag) */}
            <Link
              to="/products?category=accessories-collection"
              className="group relative h-[180px] md:h-[210px] rounded-2xl overflow-hidden bg-[#EFEFE9] p-5 flex justify-between items-center shadow-xs"
            >
              <div className="z-10 max-w-[60%]">
                <h4 className="font-sans font-bold text-base text-slate-900">Chic Accessories</h4>
                <p className="text-xs text-slate-500 mt-0.5">Complete your look</p>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1 mt-3 group-hover:translate-x-1 transition-transform">
                  SHOP NOW &rarr;
                </span>
              </div>
              <img
                src="https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=400&q=80"
                alt="Chic Accessories"
                className="w-32 h-32 object-contain transition-transform duration-500 group-hover:scale-110"
              />
            </Link>

            {/* Tile 2: Trendy Footwear (Sneakers) */}
            <Link
              to="/products?category=accessories-collection"
              className="group relative h-[180px] md:h-[210px] rounded-2xl overflow-hidden bg-[#F6F4F0] p-5 flex justify-between items-center shadow-xs"
            >
              <div className="z-10 max-w-[60%]">
                <h4 className="font-sans font-bold text-base text-slate-900">Trendy Footwear</h4>
                <p className="text-xs text-slate-500 mt-0.5">Step into comfort</p>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1 mt-3 group-hover:translate-x-1 transition-transform">
                  SHOP NOW &rarr;
                </span>
              </div>
              <img
                src="https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=400&q=80"
                alt="Trendy Footwear"
                className="w-32 h-32 object-contain transition-transform duration-500 group-hover:scale-110"
              />
            </Link>

            {/* Tile 3: Sunglasses Collection */}
            <Link
              to="/products?category=accessories-collection"
              className="group relative h-[180px] md:h-[210px] rounded-2xl overflow-hidden bg-[#EEF1F2] p-5 flex justify-between items-center shadow-xs"
            >
              <div className="z-10 max-w-[60%]">
                <h4 className="font-sans font-bold text-base text-slate-900">Sunglasses Collection</h4>
                <p className="text-xs text-slate-500 mt-0.5">Style that shines</p>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1 mt-3 group-hover:translate-x-1 transition-transform">
                  SHOP NOW &rarr;
                </span>
              </div>
              <img
                src="https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=400&q=80"
                alt="Sunglasses Collection"
                className="w-32 h-32 object-contain transition-transform duration-500 group-hover:scale-110"
              />
            </Link>

            {/* Tile 4: Effortless Outfits */}
            <Link
              to="/products?category=women-collection"
              className="group relative h-[180px] md:h-[210px] rounded-2xl overflow-hidden bg-[#FAF0F0] p-5 flex justify-between items-center shadow-xs"
            >
              <div className="z-10 max-w-[60%]">
                <h4 className="font-sans font-bold text-base text-slate-900">Effortless Outfits</h4>
                <p className="text-xs text-slate-500 mt-0.5">Everyday essentials</p>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1 mt-3 group-hover:translate-x-1 transition-transform">
                  SHOP NOW &rarr;
                </span>
              </div>
              <img
                src="https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=400&q=80"
                alt="Effortless Outfits"
                className="w-32 h-32 object-cover rounded-xl transition-transform duration-500 group-hover:scale-110"
              />
            </Link>
          </div>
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

      {/* 7. Dynamic CMS Sections */}
      {sections.length > 0 &&
        sections.map((section) => (
          <section key={section._id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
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
              {Array.isArray(section.products) && section.products.length > 0 ? (
                section.products.slice(0, 10).map((product) => (
                  <ProductCard key={product._id || product.id} product={product} />
                ))
              ) : (
                <div className="col-span-full py-8 text-center text-xs text-slate-400">
                  New seasonal silhouettes arriving shortly.
                </div>
              )}
            </div>
          </section>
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

export default HomePage;
