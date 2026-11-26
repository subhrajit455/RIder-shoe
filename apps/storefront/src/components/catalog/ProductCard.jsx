import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Check, Loader2 } from 'lucide-react';
import { formatPaise, useToast } from '@younora/shared-ui';
import { useCart, setPendingAction } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { ConfettiPop } from '../common/ConfettiPop';
import { resolveImageUrl } from '../../utils/imageUrl';

export function ProductCard({ product, badge, onQuickAdd }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const { toggleWishlist, isInWishlist, addToCart } = useCart();
  const [isHovered, setIsHovered] = useState(false);
  const [quickAddState, setQuickAddState] = useState('idle'); // 'idle' | 'loading' | 'added'

  if (!product) return null;

  const id = product._id || product.id;
  const isWishlisted = isInWishlist(id);

  // Available colors list
  const availableColors = Array.isArray(product.colors) && product.colors.length > 0
    ? product.colors
    : [];

  const initialColorIdx = React.useMemo(() => {
    if (product.initialColor) {
      const idx = availableColors.findIndex((c) => {
        const cName = typeof c === 'object' ? c.name : c;
        return cName && String(cName).trim().toLowerCase() === String(product.initialColor).trim().toLowerCase();
      });
      if (idx !== -1) return idx;
    }
    return 0;
  }, [availableColors, product.initialColor]);

  const [activeColorIdx, setActiveColorIdx] = useState(initialColorIdx);

  React.useEffect(() => {
    setActiveColorIdx(initialColorIdx);
  }, [initialColorIdx]);

  const activeColor = availableColors[activeColorIdx] || availableColors[0] || null;

  // Color-specific images for the active color
  const activeColorImages = Array.isArray(activeColor?.images)
    ? activeColor.images
      .map((img) => (typeof img === 'string' ? img : img?.url))
      .filter(Boolean)
    : [];

  const allColorImages = availableColors.flatMap((c) =>
    Array.isArray(c?.images)
      ? c.images.map((img) => (typeof img === 'string' ? img : img?.url))
      : []
  ).filter(Boolean);

  const rawImages = Array.isArray(product.media?.images)
    ? product.media.images.map((img) => (typeof img === 'string' ? img : img?.url))
    : Array.isArray(product.images)
      ? product.images.map((img) => (typeof img === 'string' ? img : img?.url))
      : [];

  // Prefer active color's images if available, otherwise general or all images
  const images = activeColorImages.length > 0
    ? activeColorImages
    : [...rawImages, ...allColorImages].filter(Boolean);

  const rawPrimary = images[0] || product.primaryImage || '/placeholder-garment.jpg';
  const rawSecondary = images[1] || rawPrimary;
  const primaryImage = resolveImageUrl(rawPrimary, '/placeholder-garment.jpg');
  const secondaryImage = resolveImageUrl(rawSecondary, primaryImage);

  // Pricing (Rule 7 integer paise)
  const sellingPrice =
    product.pricing?.sellingPrice ??
    product.sellingPrice ??
    product.priceRange?.minSelling ??
    0;
  const mrp =
    product.pricing?.mrp ??
    product.mrp ??
    product.priceRange?.minMrp ??
    sellingPrice;

  const discountPercent = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  // Badge label: custom prop, or automatic based on product flags / discount
  // Hierarchy: Manual badge > Best Seller > Discount % > Curated/Featured > New Arrival
  const displayBadge =
    badge ||
    (product.isBestSeller
      ? 'BEST SELLER'         
      : discountPercent > 0
      ? `${discountPercent}% OFF`
      : product.isFeatured
      ? 'CURATED'
      : product.isNewArrival
      ? 'NEW'
      : null);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const currentColor = activeColor || product.colors?.[0];
    const colorName = typeof currentColor === 'object' ? currentColor?.name : currentColor || 'Pristine Ivory';

    const variants = Array.isArray(product.variants) ? product.variants : [];
    const colorVariants = currentColor
      ? variants.filter((v) => {
          const vCol = typeof v.color === 'object' ? v.color?.name : v.color;
          return vCol && String(vCol).trim().toLowerCase() === String(colorName).trim().toLowerCase();
        })
      : variants;

    if (variants.length > 0 && colorVariants.length === 0) {
      toast.warning(`${product.title || product.name || 'Garment'} is currently unavailable in ${colorName}.`);
      return;
    }

    const inStockVariant = colorVariants.find((v) => (v.stockQuantity ?? v.stock ?? 0) > 0);
    if (variants.length > 0 && !inStockVariant) {
      toast.warning(`${product.title || product.name || 'Garment'} is currently out of stock in ${colorName}.`);
      return;
    }

    const chosenVariant = inStockVariant || colorVariants[0] || (variants.length === 0 ? {} : null);
    if (!chosenVariant) {
      toast.warning(`${product.title || product.name || 'Garment'} is currently unavailable in ${colorName}.`);
      return;
    }

    const variantPayload = {
      ...chosenVariant,
      sku: chosenVariant.sku || `${product.sku || 'YNR'}-${product.sizes?.[0] || 'M'}`,
      size: chosenVariant.size || product.sizes?.[0] || 'M',
      color: colorName,
      image: primaryImage,
      pricing: { sellingPrice, mrp },
      sellingPrice,
      mrp,
    };

    if (quickAddState !== 'idle') return;

    if (!isAuthenticated) {
      setPendingAction({
        type: 'add_to_cart',
        product,
        variant: variantPayload,
        qty: 1,
        redirectTo: window.location.pathname + window.location.search,
      });
      toast.info('Please sign in or register to add items to your cart.');
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }

    if (onQuickAdd) {
      onQuickAdd(product);
    } else {
      setQuickAddState('loading');
      setTimeout(() => {
        addToCart(product, variantPayload, 1);
        setQuickAddState('added');
        toast.success(`${product.title || product.name || 'Garment'} added to your cart.`);
        setTimeout(() => {
          setQuickAddState('idle');
        }, 1800);
      }, 400);
    }
  };

  const productTargetLink = product.slugWithColor
    ? `/products/${product.slugWithColor}`
    : activeColor?.name
    ? `/products/${product.slug}?color=${encodeURIComponent(activeColor.name)}`
    : `/products/${product.slug}`;

  return (
    <div
      className="group relative flex flex-col bg-transparent cursor-pointer"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Image Container (Matching Reference Image: rounded-2xl, soft sand background, borderless) */}
      <Link
        to={productTargetLink}
        className="relative block aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#F6F4F0]"
      >
        <img
          src={isHovered && secondaryImage ? secondaryImage : primaryImage}
          alt={product.title || product.name}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src =
              'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80';
          }}
        />

        {/* Top Badges (Luxury styling based on badge type) */}
        {displayBadge && (
          <span
            className={`absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm shadow-xs ${
              displayBadge === 'BEST SELLER'
                ? 'bg-[#001244] text-[#E5C05B] border border-[#D4AF37]/50'
                : String(displayBadge).includes('% OFF')
                ? 'bg-emerald-800 text-white'
                : displayBadge === 'CURATED'
                ? 'bg-[#9A6700] text-white'
                : 'bg-[#C05638] text-white'
            }`}
          >
            {displayBadge}
          </span>
        )}

        {/* Rating Pill Overlay on Image Bottom-Left (Only rendered when real rating exists) */}
        {((product.rating && Number(product.rating) > 0) ||
          (product.averageRating && Number(product.averageRating) > 0)) && (
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1 bg-white/95 backdrop-blur-xs px-1.5 py-0.5 rounded text-[10px] font-bold text-slate-800 shadow-2xs">
            <span>{Number(product.rating || product.averageRating).toFixed(1)}</span>
            <span className="text-amber-500">★</span>
            {(product.reviewsCount || product.numReviews) ? (
              <>
                <span className="text-slate-300">|</span>
                <span className="text-slate-500 font-medium">
                  {product.reviewsCount || product.numReviews}
                </span>
              </>
            ) : null}
          </div>
        )}

        {/* Handcrafted Silk Tag */}
        {product.isHandloom && (
          <span className="absolute top-2.5 right-9 px-2 py-0.5 text-[9px] font-mono font-semibold uppercase tracking-wider bg-white/90 text-slate-800 rounded-sm shadow-xs backdrop-blur-xs">
            Pure Handloom
          </span>
        )}

        {/* Wishlist Icon Button (Matching Reference Image: clean outline) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isAuthenticated) {
              setPendingAction({
                type: 'wishlist',
                product,
                redirectTo: '/wishlist',
              });
              toast.info('Please sign in or register to save items to your wishlist.');
              navigate('/login?redirect=/wishlist');
              return;
            }
            toggleWishlist(product);
          }}
          className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-[#C05638] transition-colors focus:outline-none"
          aria-label="Wishlist"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted ? 'fill-[#C05638] text-[#C05638]' : 'text-slate-400'
            }`}
          />
        </button>

        {/* Quick Add Floating Button on Image Hover with Confetti Pop */}
        <div className="absolute bottom-2.5 right-2.5 z-10">
          <ConfettiPop active={quickAddState === 'added'} />
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={quickAddState === 'loading'}
            className={`w-8 h-8 rounded-full shadow-sm flex items-center justify-center transition-all focus:outline-none ${
              quickAddState === 'added'
                ? 'bg-emerald-700 text-white opacity-100 scale-110'
                : quickAddState === 'loading'
                ? 'bg-[#001244] text-white opacity-100 scale-90'
                : 'bg-white/95 text-slate-700 hover:bg-[#C05638] hover:text-white opacity-0 group-hover:opacity-100 transform translate-y-1 group-hover:translate-y-0'
            }`}
            title="Add to Cart"
            aria-label="Add to Cart"
          >
            {quickAddState === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : quickAddState === 'added' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <ShoppingBag className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </Link>

      {/* Content Below Image (Matching Screenshot 1: Brand + Title + Price + Discount %) */}
      <div className="pt-2 flex flex-col">
        {/* Brand Name */}
        {/* <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 truncate">
          {product.brand || 'YOUNORA'}
        </span> */}

        {/* Product Title */}
        <Link to={productTargetLink}>
          <h3 className="text-xs font-normal text-slate-600 line-clamp-1 hover:text-[#E84E1B] transition-colors mt-0.5">
            {product.title || product.name}
            {product.initialColor && (
              <span className="text-slate-400"> · {product.initialColor}</span>
            )}
          </h3>
        </Link>

        {/* Price Row */}
        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
          <span className="text-xs font-bold text-slate-900">
            {formatPaise(sellingPrice)}
          </span>
          {mrp > sellingPrice && (
            <>
              <span className="text-[11px] text-slate-400 line-through">
                {formatPaise(mrp)}
              </span>
              <span className="text-[10px] font-bold text-[#E84E1B]">
                ({discountPercent}% OFF)
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
