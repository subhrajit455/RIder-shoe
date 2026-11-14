import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, ShieldCheck, ChevronLeft, ChevronRight, Gem, Award, Scissors } from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { ProductCard } from '../components/catalog/ProductCard';
import { useCart } from '../context/CartContext';
import { Button, Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

export function HomePage() {
  const { openBatchModal } = useCart();
  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [currentBannerIdx, setCurrentBannerIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadHomeData() {
      setIsLoading(true);
      try {
        const [bannersRes, homeRes] = await Promise.all([
          storefrontService.getBanners().catch(() => null),
          storefrontService.getHomePage().catch(() => null),
        ]);

        const rawBanners = bannersRes?.data || bannersRes || [];
        setBanners(Array.isArray(rawBanners) ? rawBanners : []);

        const rawSections = homeRes?.sections || homeRes?.data || [];
        setSections(Array.isArray(rawSections) ? rawSections : []);
      } finally {
        setIsLoading(false);
      }
    }
    loadHomeData();
  }, []);

  // Default fallback banner if none seeded
  const activeBanners = banners.length > 0 ? banners : [
    {
      _id: 'default-hero',
      title: 'The Royal Chanderi & Banarasi Silk Edit',
      subtitle: 'Pure Handloom Haute Couture & Artisanal Zardozi Embroidery',
      imageUrl: '/assets/hero-banner.jpg',
      linkUrl: '/products',
      ctaText: 'Explore Collection',
    },
    {
      _id: 'default-bridal',
      title: 'Heritage Bridal Trousseau 2026',
      subtitle: 'Bespoke Lehengas Handcrafted by Master Couturiers in Varanasi',
      imageUrl: '/assets/bridal-hero.jpg',
      linkUrl: '/products?category=bridal-lehengas',
      ctaText: 'Discover Bridal',
    },
  ];

  const nextBanner = () => {
    setCurrentBannerIdx((prev) => (prev + 1) % activeBanners.length);
  };

  const prevBanner = () => {
    setCurrentBannerIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
  };

  return (
    <div className="space-y-16 pb-20">
      <Seo
        title="Artisanal Handloom Silks & Bridal Couture"
        description="Bespoke Indian ethnic and contemporary bridal haute couture, handcrafted Chanderi and Banarasi silks, and verified atomic batch provenance."
        canonicalUrl="/"
      />
      {/* 1. Hero Editorial Carousel */}
      <section className="relative w-full h-[520px] md:h-[640px] bg-[#001244] overflow-hidden">
        {activeBanners.map((banner, idx) => (
          <div
            key={banner._id || idx}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
              idx === currentBannerIdx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {/* Background Image with Luxury Tint */}
            <img
              src={banner.imageUrl || '/hero-placeholder.jpg'}
              alt={banner.title}
              className="w-full h-full object-cover brightness-[0.7]"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#020B24] via-[#001244]/40 to-transparent" />

            {/* Editorial Content */}
            <div className="absolute inset-0 flex items-center">
              <div className="max-w-7xl mx-auto px-6 md:px-12 w-full">
                <div className="max-w-2xl space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="h-px w-8 bg-[#D4AF37]" />
                    <span className="text-[11px] uppercase tracking-[0.25em] text-[#FFE7A8] font-mono font-bold">
                      Atelier Collection 2026
                    </span>
                  </div>

                  <h1 className="font-serif font-bold text-3xl sm:text-5xl md:text-6xl text-white tracking-wide leading-tight">
                    {banner.title}
                  </h1>

                  <p className="text-sm md:text-base text-slate-200 font-light leading-relaxed max-w-lg">
                    {banner.subtitle}
                  </p>

                  <div className="pt-4 flex items-center gap-4">
                    <Link to={banner.linkUrl || '/products'}>
                      <Button className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-serif font-bold px-7 py-3 text-sm hover:brightness-105 shadow-xl flex items-center gap-2">
                        <span>{banner.ctaText || 'Explore Collection'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>

                    <button
                      type="button"
                      onClick={() => openBatchModal()}
                      className="px-5 py-3 border border-white/40 text-white hover:bg-white/10 text-xs font-serif tracking-wider uppercase rounded-xs transition-colors"
                    >
                      Verify Batch
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Carousel Controls */}
        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevBanner}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/10 hover:bg-white/25 text-white backdrop-blur-xs transition-colors"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={nextBanner}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/10 hover:bg-white/25 text-white backdrop-blur-xs transition-colors"
              aria-label="Next slide"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </section>

      {/* 2. Brand Heritage & Atelier Values */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E2E6EE] rounded-sm p-8 sm:p-12 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3 text-center md:text-left">
            <div className="w-12 h-12 mx-auto md:mx-0 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/50 flex items-center justify-center text-[#9A6700]">
              <Gem className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#001244]">Authentic Pure Silks</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every thread is certified 100% natural mulberry, raw tussar, or katan silk, hand-woven on heirloom looms across ancient weaving clusters.
            </p>
          </div>

          <div className="space-y-3 text-center md:text-left">
            <div className="w-12 h-12 mx-auto md:mx-0 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/50 flex items-center justify-center text-[#9A6700]">
              <Scissors className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#001244]">Heirloom Zardozi Embroidery</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Master craftsmen meticulously hand-apply genuine metallic bullion wires, dabka, sitara, and micro-pearls with centuries-old needlework.
            </p>
          </div>

          <div className="space-y-3 text-center md:text-left">
            <div className="w-12 h-12 mx-auto md:mx-0 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/50 flex items-center justify-center text-[#9A6700]">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#001244]">FIFO Batch Lineage</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              We never produce generic mass goods. Every garment carries a unique batch credential ensuring full traceability back to its artisan atelier.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Dynamic Home Sections (Curated Bridal, Best Sellers, etc.) */}
      {isLoading ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="border-b border-[#E2E6EE] pb-4">
            <Skeleton className="h-4 w-32 mb-2" />
            <Skeleton className="h-8 w-64" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white p-3 rounded-sm border border-[#E2E6EE] space-y-3">
                <Skeleton className="w-full aspect-3/4 rounded-xs" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        </section>
      ) : sections.length > 0 ? (
        sections.map((section) => (
          <section key={section._id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#E2E6EE] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                  Curated Collection
                </span>
                <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#001244] mt-1">
                  {section.title}
                </h2>
                {section.subtitle && (
                  <p className="text-xs text-slate-500 mt-1">{section.subtitle}</p>
                )}
              </div>
              <Link
                to="/products"
                className="text-xs font-serif font-bold text-[#001244] hover:text-[#9A6700] flex items-center gap-1 mt-2 sm:mt-0"
              >
                <span>View All Silhouettes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {Array.isArray(section.products) && section.products.length > 0 ? (
                section.products.slice(0, 8).map((product) => (
                  <ProductCard key={product._id || product.id} product={product} />
                ))
              ) : (
                <div className="col-span-full py-8 text-center text-xs text-slate-400">
                  New seasonal silhouettes arriving shortly.
                </div>
              )}
            </div>
          </section>
        ))
      ) : (
        /* Fallback Curated Section if no backend CMS sections defined */
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-end justify-between border-b border-[#E2E6EE] pb-4">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] font-mono font-bold text-[#9A6700]">
                Curated Atelier Showcase
              </span>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#001244] mt-1">
                The Heritage Edit
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs font-serif font-bold text-[#001244] hover:text-[#9A6700] flex items-center gap-1"
            >
              <span>Explore All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="text-center py-12 bg-white rounded-sm border border-[#E2E6EE] p-8 space-y-4">
            <Sparkles className="w-10 h-10 text-[#D4AF37] mx-auto" />
            <h3 className="font-serif font-bold text-lg text-[#001244]">Explore Complete Haute Couture Catalog</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Discover authentic handloom Anarkalis, bridal lehengas, Banarasi silks, and regal sherwanis.
            </p>
            <Link to="/products">
              <Button className="mt-2 bg-[#001244] text-white hover:bg-[#001244]/90 text-xs px-6 py-2.5">
                Browse Silhouettes
              </Button>
            </Link>
          </div>
        </section>
      )}

      {/* 4. Atelier Batch Transparency Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#001244] text-white rounded-sm p-8 sm:p-12 relative overflow-hidden border border-[#D4AF37]/50 shadow-xl">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none flex items-center justify-center">
            <ShieldCheck className="w-96 h-96 text-[#D4AF37]" />
          </div>

          <div className="relative z-10 max-w-xl space-y-4">
            <span className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-widest bg-[#D4AF37] text-[#001244] rounded-xs inline-block">
              §11 FIFO Authenticity Standard
            </span>

            <h3 className="font-serif font-bold text-2xl sm:text-4xl text-white tracking-wide">
              Verify Your Garment’s Artisan Lineage
            </h3>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-light">
              We believe in complete transparency. Every Younora luxury creation is stamped with a batch code that tracks the workshop origin, date of hand-weaving, and fabric composition.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Button
                onClick={() => openBatchModal()}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-serif font-bold px-6 py-2.5 text-xs hover:brightness-105 shadow-md flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify Batch Number</span>
              </Button>

              <Link
                to="/batches"
                className="text-xs text-[#FFE7A8] hover:underline font-mono"
              >
                Learn how batch verification works &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
