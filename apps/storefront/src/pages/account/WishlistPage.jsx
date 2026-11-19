import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, ArrowRight, Loader2 } from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import {
  useCart,
  extractWishlistItems,
  getWishlistItemProductId,
  matchesWishlistItem,
} from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { formatPaise, useToast } from '@younora/shared-ui';
import { Seo } from '../../components/common/Seo';

function resolveProductImage(prod) {
  if (!prod) return '/placeholder-garment.jpg';
  if (prod.primaryImage && typeof prod.primaryImage === 'string') return prod.primaryImage;
  if (prod.image && typeof prod.image === 'string') return prod.image;

  // Try colors subdocument array
  if (Array.isArray(prod.colors)) {
    for (const c of prod.colors) {
      if (Array.isArray(c?.images)) {
        for (const img of c.images) {
          if (typeof img === 'string' && img.trim()) return img;
          if (img?.url && img.url.trim()) return img.url;
        }
      }
    }
  }

  // Try media subdocument
  if (Array.isArray(prod.media?.images)) {
    for (const img of prod.media.images) {
      if (typeof img === 'string' && img.trim()) return img;
      if (img?.url && img.url.trim()) return img.url;
    }
  }

  // Try root images array
  if (Array.isArray(prod.images)) {
    for (const img of prod.images) {
      if (typeof img === 'string' && img.trim()) return img;
      if (img?.url && img.url.trim()) return img.url;
    }
  }

  // Try variants array
  if (Array.isArray(prod.variants)) {
    for (const v of prod.variants) {
      if (v?.image && typeof v.image === 'string') return v.image;
      if (Array.isArray(v?.images)) {
        for (const img of v.images) {
          if (typeof img === 'string' && img.trim()) return img;
          if (img?.url && img.url.trim()) return img.url;
        }
      }
    }
  }

  return 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=400&q=80';
}

function resolveProductPricing(prod) {
  if (!prod) return { price: 0, mrp: 0, discountPercent: 0 };

  const price =
    prod.variants?.[0]?.pricing?.sellingPrice ??
    prod.variants?.[0]?.sellingPrice ??
    prod.pricing?.sellingPrice ??
    prod.sellingPrice ??
    prod.priceRange?.minSelling ??
    prod.priceRange?.min ??
    prod.price ??
    0;

  const mrp =
    prod.variants?.[0]?.pricing?.mrp ??
    prod.variants?.[0]?.mrp ??
    prod.pricing?.mrp ??
    prod.mrp ??
    prod.priceRange?.minMrp ??
    prod.priceRange?.maxSelling ??
    prod.priceRange?.maxMrp ??
    prod.priceRange?.max ??
    price;

  const discountPercent = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return { price, mrp, discountPercent };
}

export function WishlistPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isAccountSubpage = location.pathname.startsWith('/account');

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const { addToCart, removeFromWishlist, setWishlist } = useCart();
  const { isAuthenticated } = useCustomerAuth();
  const toast = useToast();

  const loadWishlist = async () => {
    try {
      setIsLoading(true);
      if (!isAuthenticated) {
        setItems([]);
        return;
      }
      const res = await storefrontService.getWishlist();
      const remoteList = extractWishlistItems(res);
      const normalized = remoteList.map((i) => {
        const p = i.product || i;
        const pid = getWishlistItemProductId(i);
        return {
          ...p,
          _id: pid || p._id || p.id,
          productId: pid || p._id || p.id,
        };
      });
      setItems(normalized);
      if (typeof setWishlist === 'function') {
        setWishlist(normalized);
      }
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, [isAuthenticated]);

  const handleRemove = async (productId) => {
    try {
      const idStr = String(productId || '');
      if (typeof removeFromWishlist === 'function') {
        removeFromWishlist(idStr);
      } else if (isAuthenticated) {
        await storefrontService.removeFromWishlist(idStr).catch(() => {});
      }
      setItems((prev) => prev.filter((i) => !matchesWishlistItem(i, idStr)));
      toast.info('Item removed from wishlist');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to remove item');
    }
  };

  const handleMoveToBag = async (product) => {
    try {
      const prod = product.product || product;
      const prodId = getWishlistItemProductId(product);
      const { price, mrp } = resolveProductPricing(prod);
      const photo = resolveProductImage(prod);
      const firstColor = prod.colors?.[0];
      const colorName = typeof firstColor === 'object' ? firstColor?.name : firstColor || 'Original';

      const variant = prod.variants?.[0] || {
        _id: prodId,
        sku: prod.sku || `${prod.slug || 'garment'}-STD`,
        size: 'M',
        color: colorName,
        image: photo,
        pricing: { sellingPrice: price, mrp },
        sellingPrice: price,
        mrp,
      };

      addToCart(prod, variant, 1);

      if (typeof removeFromWishlist === 'function') {
        removeFromWishlist(prodId);
      } else if (isAuthenticated) {
        await storefrontService.removeFromWishlist(prodId).catch(() => {});
      }
      setItems((prev) => prev.filter((i) => !matchesWishlistItem(i, prodId)));
      toast.success('Moved to shopping cart');
      navigate('/cart');
    } catch (err) {
      toast.error(err?.message || 'Could not move item to cart');
    }
  };

  // Unauthenticated State View
  const unauthenticatedView = (
    <div className="bg-white rounded-xl sm:rounded-2xl border border-[#E2E6EE] shadow-xs p-3.5 sm:p-8">
      <div className="text-center py-10 sm:py-20 bg-[#FAF7F2]/60 rounded-xl sm:rounded-2xl border border-dashed border-[#E2E6EE] px-4">
        <Heart className="w-8 h-8 sm:w-12 sm:h-12 text-[#C05638] mx-auto mb-2 sm:mb-3" />
        <h2 className="font-serif text-sm sm:text-lg font-bold text-[#001244]">
          Sign In to View Your Wishlist
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4 sm:mb-6">
          Please sign in or create an account to curate and view your bespoke wishlist across all devices.
        </p>
        <div className="flex items-center justify-center gap-2 sm:gap-3">
          <Link
            to="/login?redirect=/wishlist"
            className="inline-flex items-center gap-1.5 py-2 sm:py-2.5 px-4 sm:px-6 rounded-md sm:rounded-xl bg-[#001244] text-white text-[11px] sm:text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors shadow-xs"
          >
            Sign In
          </Link>
          <Link
            to="/register?redirect=/wishlist"
            className="inline-flex items-center gap-1.5 py-2 sm:py-2.5 px-4 sm:px-6 rounded-md sm:rounded-xl border border-slate-300 text-slate-700 text-[11px] sm:text-xs font-semibold uppercase tracking-wider hover:bg-slate-50 transition-colors shadow-xs"
          >
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );

  // Authenticated State View
  const mainContentView = (
    <div className="bg-white rounded-xl sm:rounded-2xl border border-[#E2E6EE] shadow-xs p-3.5 sm:p-6 md:p-8">
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-3 sm:pb-5 mb-3 sm:mb-6 border-b border-slate-100 gap-2">
        <div>
          <h1 className="font-serif text-sm sm:text-xl md:text-2xl font-bold text-[#001244] flex items-center gap-1.5 sm:gap-2">
            <Heart className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 fill-rose-500 shrink-0" />
            <span>Saved Haute Couture Wishlist</span>
          </h1>
          <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1">
            Curate your private bespoke collection and move pieces to bag when ready to tailor.
          </p>
        </div>
        <span className="font-mono text-[10px] sm:text-xs font-semibold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 text-[#9A6700] shrink-0">
          {items.length} {items.length === 1 ? 'Garment' : 'Garments'}
        </span>
      </div>

      {isLoading ? (
        <div className="py-12 sm:py-20 text-center text-[11px] sm:text-xs text-slate-500">
          <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-[#001244] animate-spin mx-auto mb-2 sm:mb-3" />
          Opening your private wishlist atelier...
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-10 sm:py-20 bg-[#FAF7F2]/60 rounded-xl sm:rounded-2xl border border-dashed border-[#E2E6EE] px-4">
          <Heart className="w-8 h-8 sm:w-12 sm:h-12 text-slate-300 mx-auto mb-2 sm:mb-3" />
          <h2 className="font-serif text-sm sm:text-lg font-bold text-[#001244]">
            Your Wishlist is Empty
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4 sm:mb-6">
            You haven't saved any garments to your private atelier yet. Discover our artisanal Banarasi and Chanderi silks.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 py-2 sm:py-2.5 px-4 sm:px-6 rounded-md sm:rounded-xl bg-[#001244] text-white text-[11px] sm:text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors shadow-xs"
          >
            <span>Discover Collections</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#D4AF37]" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
          {items.map((item) => {
            const product = item.product || item;
            const prodId = product._id || product.id || item.productId || item._id;
            const { price, mrp, discountPercent } = resolveProductPricing(product);
            const photo = resolveProductImage(product);
            const title = product.name || product.title || 'Luxury Garment';

            return (
              <div
                key={prodId}
                className="group rounded-xl border border-[#EAE4DC] overflow-hidden bg-white hover:border-[#D4AF37] hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Image Container with Badges (Reduced height: aspect-[4/5]) */}
                  <Link
                    to={product.slug ? `/products/${product.slug}` : '/products'}
                    className="relative block aspect-[4/5] bg-[#FAF7F2] overflow-hidden"
                  >
                    <img
                      src={photo}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      onError={(e) => {
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=400&q=80';
                      }}
                    />

                    {/* Top Badges */}
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex flex-col gap-1">
                      {discountPercent > 0 && (
                        <span className="px-1.5 py-0.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider rounded-xs bg-[#C05638] text-white shadow-xs">
                          -{discountPercent}%
                        </span>
                      )}
                      {product.isNewArrival && (
                        <span className="px-1.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-wider rounded-xs bg-[#001244] text-white shadow-xs">
                          New
                        </span>
                      )}
                    </div>

                    {/* Remove from Wishlist Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleRemove(prodId);
                      }}
                      className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/90 backdrop-blur-xs text-slate-500 hover:text-rose-600 hover:bg-white shadow-xs transition-all focus:outline-none flex items-center justify-center"
                      title="Remove from wishlist"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </Link>

                  {/* Content: Title & Price Only (Brand and Fabric removed) */}
                  <div className="p-2 sm:p-3 space-y-1">
                    <Link
                      to={product.slug ? `/products/${product.slug}` : '/products'}
                      className="font-serif font-bold text-[11px] sm:text-xs text-[#001244] hover:text-[#9A6700] transition-colors line-clamp-1 leading-snug block"
                    >
                      {title}
                    </Link>

                    {/* Pricing Display */}
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-xs sm:text-sm text-[#001244]">
                        {formatPaise(price)}
                      </span>
                      {mrp > price && (
                        <span className="font-mono text-[10px] sm:text-xs text-slate-400 line-through">
                          {formatPaise(mrp)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Move to Bag Action Button */}
                <div className="p-2 pt-0 sm:p-3 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => handleMoveToBag(product)}
                    className="w-full py-2 sm:py-2.5 px-2 rounded-lg bg-[#001244] hover:bg-[#001b66] text-white text-[10px] sm:text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-xs"
                  >
                    <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#D4AF37]" />
                    <span>Move to Bag</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // If inside Account Portal (/account/wishlist)
  if (isAccountSubpage) {
    return (
      <div className="space-y-4 sm:space-y-6">
        {!isAuthenticated ? unauthenticatedView : mainContentView}
      </div>
    );
  }

  // Standalone Route (/wishlist) with proper luxury centered container (Fixes full-width issue)
  return (
    <div className="min-h-screen bg-[#FAF7F2] py-4 sm:py-10">
      <Seo
        title={`Saved Wishlist (${items.length}) | Younora Haute Couture`}
        description="View and manage your private wishlist of master-woven sarees, bridal lehengas, and contemporary ethnic couture."
        canonicalUrl="/wishlist"
      />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-3 sm:space-y-6">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-1.5 text-[10px] sm:text-xs text-slate-500">
          <Link to="/" className="hover:text-[#9A6700]">Home</Link>
          <span>/</span>
          <span className="font-semibold text-[#001244]">Saved Wishlist</span>
        </nav>

        {!isAuthenticated ? unauthenticatedView : mainContentView}
      </div>
    </div>
  );
}

export default WishlistPage;
