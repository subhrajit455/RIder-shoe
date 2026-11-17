import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import {
  useCart,
  extractWishlistItems,
  getWishlistItemProductId,
  matchesWishlistItem,
} from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { formatPaise, useToast } from '@younora/shared-ui';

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

  return '/placeholder-garment.jpg';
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

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-[#E2E6EE] shadow-xs p-6 sm:p-8">
          <div className="text-center py-20 bg-[#FAF7F2]/60 rounded-2xl border border-dashed border-[#E2E6EE]">
            <Heart className="w-12 h-12 text-[#C05638] mx-auto mb-3" />
            <h2 className="font-serif text-lg font-bold text-[#001244]">
              Sign In to View Your Wishlist
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              Please sign in or create an account to curate and view your bespoke wishlist across all devices.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link
                to="/login?redirect=/wishlist"
                className="inline-flex items-center gap-2 py-2.5 px-6 rounded-xl bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors shadow-xs"
              >
                Sign In
              </Link>
              <Link
                to="/register?redirect=/wishlist"
                className="inline-flex items-center gap-2 py-2.5 px-6 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold uppercase tracking-wider hover:bg-slate-50 transition-colors shadow-xs"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#E2E6EE] shadow-xs p-6 sm:p-8">
        <div className="flex items-center justify-between pb-5 mb-6 border-b border-slate-100">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#001244] flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
              <span>Saved Haute Couture Wishlist</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Curate your private bespoke collection and move pieces to bag when ready to tailor.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#D4AF37]/40 text-[#9A6700]">
            {items.length} {items.length === 1 ? 'Garment' : 'Garments'}
          </span>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Opening your private wishlist atelier...
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 bg-[#FAF7F2]/60 rounded-2xl border border-dashed border-[#E2E6EE]">
            <Heart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h2 className="font-serif text-lg font-bold text-[#001244]">
              Your Wishlist is Empty
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              You haven't saved any garments to your private atelier yet. Discover our artisanal Banarasi and Chanderi silks.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 py-2.5 px-6 rounded-xl bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors shadow-xs"
            >
              <span>Discover Collections</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {items.map((item) => {
              const product = item.product || item;
              const prodId = product._id || product.id || item.productId || item._id;
              const { price, mrp, discountPercent } = resolveProductPricing(product);
              const photo = resolveProductImage(product);
              const title = product.name || product.title || 'Luxury Garment';

              return (
                <div
                  key={prodId}
                  className="group rounded-2xl border border-[#EAE4DC] overflow-hidden bg-white hover:border-[#D4AF37] hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Image Container with Badges */}
                    <Link
                      to={`/products/${product.slug}`}
                      className="relative block aspect-[3/4] bg-[#FAF7F2] overflow-hidden"
                    >
                      <img
                        src={photo}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        onError={(e) => {
                          e.currentTarget.src = '/placeholder-garment.jpg';
                        }}
                      />

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
                        {discountPercent > 0 && (
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm bg-[#C05638] text-white shadow-xs">
                            -{discountPercent}%
                          </span>
                        )}
                        {product.isNewArrival && (
                          <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-sm bg-[#001244] text-white shadow-xs">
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
                        className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 backdrop-blur-xs text-slate-500 hover:text-rose-600 hover:bg-white shadow-xs transition-all focus:outline-none"
                        title="Remove from wishlist"
                        aria-label="Remove from wishlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Link>

                    {/* Content */}
                    <div className="p-4">
                      {product.brand && (
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#9A6700] block mb-1">
                          {product.brand}
                        </span>
                      )}
                      <Link
                        to={`/products/${product.slug}`}
                        className="font-serif font-bold text-sm text-[#001244] hover:text-[#9A6700] transition-colors line-clamp-1"
                      >
                        {title}
                      </Link>

                      {/* Pricing Display */}
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="font-mono font-bold text-sm text-[#001244]">
                          {formatPaise(price)}
                        </span>
                        {mrp > price && (
                          <span className="font-mono text-xs text-slate-400 line-through">
                            {formatPaise(mrp)}
                          </span>
                        )}
                      </div>

                      {product.fabric && (
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                          Fabric: {product.fabric}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Move to Bag Action Button */}
                  <div className="p-4 pt-0">
                    <button
                      type="button"
                      onClick={() => handleMoveToBag(product)}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-xs"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Move to Bag</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default WishlistPage;

