import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { formatPaise } from '@younora/shared-ui';
import { useCart } from '../../context/CartContext';

export function ProductCard({ product }) {
  const { toggleWishlist, isInWishlist } = useCart();
  const [isHovered, setIsHovered] = useState(false);

  if (!product) return null;

  const id = product._id || product.id;
  const isWishlisted = isInWishlist(id);

  // Images
  const images = Array.isArray(product.media?.images)
    ? product.media.images.map((img) => (typeof img === 'string' ? img : img.url))
    : Array.isArray(product.images)
    ? product.images
    : [];
  const primaryImage = images[0] || product.primaryImage || '/placeholder-garment.jpg';
  const secondaryImage = images[1] || primaryImage;

  // Pricing (Rule 7 integer paise)
  const sellingPrice = product.pricing?.sellingPrice || product.sellingPrice || 0;
  const mrp = product.pricing?.mrp || product.mrp || 0;
  const discountPercent = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  // Colors
  const colors = Array.isArray(product.colors) ? product.colors : [];

  return (
    <div
      className="group relative flex flex-col bg-white rounded-sm overflow-hidden border border-[#E2E6EE] hover:border-[#D4AF37]/50 hover:shadow-lg transition-all duration-300"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Image Container */}
      <Link
        to={`/products/${product.slug}`}
        className="relative block aspect-3/4 w-full bg-[#FAF7F2] overflow-hidden"
      >
        <img
          src={isHovered && secondaryImage ? secondaryImage : primaryImage}
          alt={product.title || product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            e.target.style.display = 'none';
          }}
        />

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#C2273D] text-white rounded-xs shadow-xs">
            {discountPercent}% OFF
          </span>
        )}

        {/* Handcrafted Silk Tag */}
        {product.isHandloom && (
          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 text-[9px] font-mono font-semibold uppercase tracking-wider bg-[#001244]/80 text-[#FFE7A8] rounded-xs backdrop-blur-xs">
            Pure Handloom
          </span>
        )}
      </Link>

      {/* Wishlist Floating Button */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleWishlist(product);
        }}
        className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 text-slate-600 hover:text-rose-600 hover:bg-white shadow-sm transition-all focus:outline-none"
        aria-label="Wishlist"
      >
        <Heart
          className={`w-4 h-4 transition-colors ${
            isWishlisted ? 'fill-rose-600 text-rose-600' : 'text-slate-600'
          }`}
        />
      </button>

      {/* Content */}
      <div className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          {/* Subcategory or Audience */}
          <span className="text-[10px] uppercase tracking-widest text-[#9A6700] font-semibold block mb-1">
            {product.category?.name || product.subcategory?.name || 'Haute Couture'}
          </span>

          {/* Title */}
          <Link to={`/products/${product.slug}`}>
            <h3 className="font-serif font-bold text-xs sm:text-sm text-[#001244] line-clamp-2 hover:text-[#9A6700] transition-colors leading-snug">
              {product.title || product.name}
            </h3>
          </Link>
        </div>

        <div className="pt-2">
          {/* Color Dots */}
          {colors.length > 0 && (
            <div className="flex items-center gap-1 mb-2">
              {colors.slice(0, 4).map((c, i) => (
                <span
                  key={i}
                  title={typeof c === 'object' ? c.name : c}
                  className="w-2.5 h-2.5 rounded-full border border-slate-300 inline-block shadow-2xs"
                  style={{ backgroundColor: typeof c === 'object' ? c.hex || '#001244' : '#001244' }}
                />
              ))}
              {colors.length > 4 && (
                <span className="text-[10px] text-slate-400 font-mono">+{colors.length - 4}</span>
              )}
            </div>
          )}

          {/* Pricing */}
          <div className="flex items-baseline gap-2">
            <span className="font-serif font-bold text-sm text-[#001244]">
              {formatPaise(sellingPrice)}
            </span>
            {mrp > sellingPrice && (
              <span className="text-xs text-slate-400 line-through">
                {formatPaise(mrp)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

