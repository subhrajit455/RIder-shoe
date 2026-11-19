import React, { useState } from 'react';
import {
  Button,
  Badge,
  Drawer,
  CardSkeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import {
  ShoppingBag,
  Heart,
  Share2,
  Check,
  Star,
  ShieldCheck,
  ArrowRight,
  Search,
  User,
} from 'lucide-react';

export function DesignShowcase() {
  const { addToast } = useToast();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);

  // Sample luxury products strictly conforming to Rule 7 (paise)
  const product = {
    title: 'The Noor-e-Kashmir Pashmina Shawl',
    subtitle: 'Hand-woven Sozni needlework on 100% pure Himalayan Cashmere',
    mrpPaise: 4800000, // ₹48,000.00
    sellingPricePaise: 3850000, // ₹38,500.00
    rating: 4.9,
    reviewsCount: 38,
    sizes: ['Free Size'],
    inStock: true,
  };

  return (
    <div className="min-h-screen bg-white text-[#1E293B]">
      {/* Top Banner */}
      <div className="bg-[#000D2E] text-slate-300 py-2 px-6 text-xs text-center border-b border-[#071B4C] flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37] font-medium hidden sm:inline">
          Complimentary Express Shipping Across India
        </span>
        <span className="text-[11px] tracking-wide mx-auto sm:mx-0">
          Festive Haute Couture Collection &bull; Handcrafted Artisan Batches
        </span>
        <a
          href="#batch-lookup"
          className="text-[11px] uppercase tracking-wider text-slate-300 hover:text-ynr-gold-500 transition-colors hidden sm:inline"
        >
          Verify Batch
        </a>
      </div>

      {/* Editorial Luxury Topbar with Official Logo */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          {/* Logo & Brand Identity */}
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Younora Logo"
              className="h-12 w-12 object-contain drop-shadow-sm"
            />
            <div>
              <span className="text-2xl font-serif tracking-[0.12em] font-bold text-ynr-navy-900 block leading-none">
                YOUNORA
              </span>
              <span className="text-[9px] uppercase tracking-[0.25em] text-ynr-gold-600 font-semibold mt-1 block">
                Luxury Indian Haute Couture
              </span>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="hidden md:flex items-center gap-8 text-xs uppercase tracking-[0.12em] font-medium text-ynr-navy-900">
            <a href="#sarees" className="hover:text-ynr-gold-500 transition-colors">
              Silk Sarees
            </a>
            <a href="#lehengas" className="hover:text-ynr-gold-500 transition-colors">
              Bridal Lehengas
            </a>
            <a href="#shawls" className="hover:text-ynr-gold-500 transition-colors">
              Artisanal Shawls
            </a>
            <a href="#reselling" className="text-ynr-gold-600 font-semibold hover:text-ynr-navy-900 transition-colors">
              Reseller Program
            </a>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="p-2 text-slate-600 hover:text-ynr-navy-900 transition-colors"
              aria-label="Search Catalog"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="p-2 text-slate-600 hover:text-[#001244] transition-colors"
              aria-label="Customer Account"
            >
              <User className="h-4 w-4" />
            </button>
            <Button
              variant="dark"
              size="sm"
              onClick={() => setIsCartOpen(true)}
              leftIcon={ShoppingBag}
            >
              Bag (1)
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-12 space-y-16">
        {/* Editorial Haute Couture Hero Banner */}
        <section className="relative rounded-sm overflow-hidden bg-gradient-to-r from-[#000D2E] via-[#001244] to-[#071B4C] text-white p-8 md:p-16 border border-[#071B4C] shadow-lg">
          <div className="max-w-xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-sm bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3E5AB] text-xs font-semibold uppercase tracking-[0.15em]">
              Autumn / Winter 2026 Collection
            </div>
            <h2 className="text-4xl md:text-5xl font-serif font-bold text-white leading-tight tracking-wide">
              Timeless Elegance Woven in Silk & Gold
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed font-light">
              Explore authentic Varanasi katan silk sarees, bespoke bridal anarkalis, and certified Himalayan pashminas handcrafted by master looms.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Button variant="primary" size="lg">
                Explore Collection
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="border-slate-500 text-white bg-transparent hover:bg-white/10"
              >
                Artisan Lineage
              </Button>
            </div>
          </div>
        </section>

        {/* Product Showcase Card Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-2xl font-serif font-bold text-[#001244]">
                Storefront Luxury Product Card Spec
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Prices strictly computed and formatted in integer paise with authentic MRP and Selling Price display.
              </p>
            </div>
            <Badge variant="gold">Silk Mark Certified</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Live Product Card */}
            <div className="rounded-sm border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-luxury transition-all duration-300 flex flex-col justify-between">
              {/* Product Visual Area */}
              <div className="relative aspect-[3/4] bg-[#F8FAFC] overflow-hidden flex items-center justify-center p-6 text-center border-b border-slate-100">
                <div className="space-y-2">
                  <p className="font-serif italic text-lg text-slate-600">
                    [ Artisanal Pashmina Drape Image ]
                  </p>
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">
                    Vais Bucket CDN Optimised
                  </span>
                </div>

                {/* Badges Overlay */}
                <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                  <Badge variant="navy">Haute Couture</Badge>
                  <Badge variant="gold">20% Festive Savings</Badge>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsWishlisted(!isWishlisted);
                    addToast({
                      type: 'info',
                      title: isWishlisted ? 'Removed' : 'Added to Wishlist',
                      message: product.title,
                    });
                  }}
                  className="absolute top-3 right-3 h-9 w-9 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200 flex items-center justify-center text-[#001244] hover:text-[#B3261E] transition-colors shadow-xs"
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B3261E] text-[#B3261E]' : ''}`} />
                </button>
              </div>

              {/* Card Details */}
              <div className="p-5 space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#B27D31] mb-1">
                    <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                    <span className="font-semibold text-[#001244]">{product.rating}</span>
                    <span className="text-slate-500">({product.reviewsCount} verified reviews)</span>
                  </div>
                  <h4 className="font-serif text-lg font-semibold text-[#001244] leading-snug">
                    {product.title}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                    {product.subtitle}
                  </p>
                </div>

                {/* Price Display (Rule 7) */}
                <div className="flex items-baseline gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xl font-bold font-serif text-[#001244] tabular-nums">
                    {formatPaise(product.sellingPricePaise)}
                  </span>
                  <span className="text-xs text-slate-400 line-through tabular-nums">
                    {formatPaise(product.mrpPaise)}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-sm">
                    Save {formatPaise(product.mrpPaise - product.sellingPricePaise)}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    variant="primary"
                    className="flex-1"
                    leftIcon={ShoppingBag}
                    onClick={() => {
                      setIsCartOpen(true);
                      addToast({
                        type: 'success',
                        title: 'Added to Bag',
                        message: `${product.title} added to your luxury shopping bag.`,
                      });
                    }}
                  >
                    Add to Bag
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    title="Share & Earn (Reseller Margin)"
                    onClick={() =>
                      addToast({
                        type: 'info',
                        title: 'Reseller Share Link Generated',
                        message: 'Earn up to ₹3,500 margin on referred sales.',
                      })
                    }
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Shimmer Card Skeleton */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                Loading Skeleton Spec
              </p>
              <CardSkeleton />
            </div>

            {/* Authenticity Guarantee Card */}
            <div className="rounded-sm border border-slate-200 bg-[#F8FAFC] p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-10 w-10 rounded-full bg-[#001244] text-[#D4AF37] flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h4 className="font-serif text-lg font-bold text-[#001244]">
                  Batch Lineage Guarantee
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Every Younora creation is tagged with a unique batch certificate number verifiable directly via our public authenticity lookup.
                </p>
                <div className="space-y-2 pt-2 text-xs text-[#001244]">
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>100% Silk Mark certified natural fibers</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Direct-from-loom master artisan lineage</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Transparent GST tax invoice with batch number</span>
                  </div>
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                rightIcon={ArrowRight}
              >
                Verify Batch Authenticity
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Cart Drawer Preview */}
      <Drawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        title="Luxury Shopping Bag"
        description="1 artisanal creation in your bag"
      >
        <div className="space-y-6 flex flex-col h-full justify-between">
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-3 rounded-sm border border-slate-200 bg-[#F8FAFC]">
              <div className="h-20 w-16 bg-slate-200 rounded-sm flex items-center justify-center text-[10px] text-slate-600 text-center font-mono p-1">
                Shawl
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-xs font-semibold text-[#001244]">
                  {product.title}
                </p>
                <p className="text-[11px] text-slate-500">Qty: 1 &bull; Free Size</p>
                <p className="text-sm font-serif font-bold text-[#001244]">
                  {formatPaise(product.sellingPricePaise)}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-semibold text-[#001244]">
                {formatPaise(product.sellingPricePaise)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-emerald-700">
              <span>Delivery Charges</span>
              <span className="font-semibold uppercase tracking-wider">Complimentary</span>
            </div>
            <div className="flex justify-between text-base font-serif font-bold border-t border-slate-200 pt-3">
              <span>Total Payable</span>
              <span className="text-[#001244]">
                {formatPaise(product.sellingPricePaise)}
              </span>
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => {
                setIsCartOpen(false);
                addToast({
                  type: 'info',
                  title: 'Checkout Preview',
                  message: 'Proceeding to atomic order reservation preview.',
                });
              }}
            >
              Proceed to Checkout
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
