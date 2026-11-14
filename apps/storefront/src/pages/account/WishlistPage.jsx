import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { useCart } from '../../context/CartContext';
import { formatPaise, useToast } from '@younora/shared-ui';

export function WishlistPage() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const { addToCart, openCart } = useCart();
  const toast = useToast();

  const loadWishlist = async () => {
    try {
      setIsLoading(true);
      const res = await storefrontService.getWishlist();
      const list = res?.data || res?.items || res || [];
      setItems(Array.isArray(list) ? list : []);
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, []);

  const handleRemove = async (productId) => {
    try {
      await storefrontService.removeFromWishlist(productId);
      setItems((prev) => prev.filter((i) => i.productId !== productId && i.product?._id !== productId));
      toast.info('Item removed from wishlist');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to remove item');
    }
  };

  const handleMoveToBag = async (product) => {
    try {
      // Add standard or first variant to cart
      const variant = product.variants?.[0] || {
        _id: product._id,
        sku: product.sku || `${product.slug}-STD`,
        size: 'M',
        color: product.colors?.[0] || 'Original',
        pricing: { sellingPrice: product.priceRange?.min || product.price || 0 },
      };

      addToCart(product, variant, 1);

      // Remove from wishlist
      await storefrontService.removeFromWishlist(product._id);
      setItems((prev) => prev.filter((i) => i.productId !== product._id && i.product?._id !== product._id));
      toast.success('Moved to shopping bag');
      openCart();
    } catch (err) {
      toast.error(err?.message || 'Could not move item to bag');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xs p-6">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-100">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#001244] flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
              <span>Saved Haute Couture Wishlist</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Curate your private bespoke collection and move pieces to bag when ready to tailor.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded bg-[#FAF7F2] border border-[#D4AF37]/40 text-[#9A6700]">
            {items.length} {items.length === 1 ? 'Garment' : 'Garments'}
          </span>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Opening your private wishlist atelier...
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-[#FAF7F2]/50 rounded border border-dashed border-[#E2E6EE]">
            <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h2 className="font-serif text-base font-bold text-[#001244]">
              Your Wishlist is Empty
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              You haven't saved any garments to your private atelier yet. Discover our artisanal Banarasi and Chanderi silks.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 py-2 px-5 rounded bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
            >
              <span>Discover Collections</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const product = item.product || item;
              const prodId = product._id || item.productId;
              const price = product.priceRange?.min || product.price || 0;
              const photo = product.primaryImage || product.images?.[0] || '';

              return (
                <div
                  key={prodId}
                  className="group rounded-lg border border-[#E2E6EE] overflow-hidden bg-white hover:border-[#D4AF37] transition-all shadow-xs flex flex-col justify-between"
                >
                  <div>
                    {/* Image Container */}
                    <div className="relative aspect-3/4 bg-slate-100 overflow-hidden">
                      {photo ? (
                        <img
                          src={photo}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Sparkles className="w-8 h-8 text-slate-300" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemove(prodId)}
                        className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 backdrop-blur-xs text-slate-500 hover:text-rose-600 shadow-xs transition-colors"
                        title="Remove from wishlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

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
                        {product.name}
                      </Link>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="font-mono font-bold text-sm text-[#001244]">
                          {formatPaise(price)}
                        </span>
                        {product.priceRange?.max && product.priceRange.max > price && (
                          <span className="font-mono text-xs text-slate-400 line-through">
                            {formatPaise(product.priceRange.max)}
                          </span>
                        )}
                      </div>
                      {product.fabric && (
                        <p className="text-[11px] text-slate-500 mt-1">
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
                      className="w-full py-2.5 px-3 rounded bg-[#001244] hover:bg-[#001b66] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-xs"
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

