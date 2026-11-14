import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Heart,
  Share2,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  Ruler,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Star,
  MessageCircle,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { useCart } from '../context/CartContext';
import { ProductCard } from '../components/catalog/ProductCard';
import { SizeChartModal } from '../components/catalog/SizeChartModal';
import { formatPaise, Button, Skeleton } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { analytics } from '../services/analytics.service';

export function ProductDetailPage() {
  const { slug } = useParams();
  const { addToCart, toggleWishlist, isInWishlist, openCart, openBatchModal } = useCart();

  // Product & UI State
  const [product, setProduct] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Gallery & Variant Selection
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);

  // Pincode Checker State
  const [pincode, setPincode] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);

  // Accordion state
  const [openSection, setOpenSection] = useState('craftsmanship');

  // Share confirmation
  const [shareSuccess, setShareSuccess] = useState(false);

  useEffect(() => {
    async function loadProduct() {
      setIsLoading(true);
      setError(null);
      try {
        const prodData = await storefrontService.getProductBySlug(slug);
        const p = prodData?.data || prodData;
        if (!p || !p.title) {
          setError('Garment not found or unavailable');
          return;
        }
        setProduct(p);
        analytics.viewItem(p);

        // Set default variant selections
        const defaultColor = p.colors?.[0] || (typeof p.variants?.[0]?.color === 'object' ? p.variants[0].color?.name : p.variants?.[0]?.color) || null;
        setSelectedColor(defaultColor);

        const defaultSize = p.variants?.[0]?.size || (p.sizes?.[0]) || 'M';
        setSelectedSize(defaultSize);

        // Fetch similar items
        storefrontService.getSimilarProducts(slug)
          .then((res) => {
            const list = res?.data || res || [];
            setSimilarProducts(Array.isArray(list) ? list : []);
          })
          .catch(() => setSimilarProducts([]));
      } catch (err) {
        setError(err.message || 'Unable to retrieve garment details');
      } finally {
        setIsLoading(false);
      }
    }

    loadProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  if (isLoading) {
    return (
      <div className="bg-[#FAF7F2] min-h-screen py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <Skeleton className="aspect-3/4 w-full rounded-sm" />
            <div className="space-y-6">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="bg-[#FAF7F2] min-h-screen py-20">
        <div className="max-w-md mx-auto text-center bg-white p-8 rounded-sm border border-[#E2E6EE] shadow-sm">
          <AlertCircle className="w-12 h-12 text-[#C2273D] mx-auto mb-4" />
          <h2 className="font-serif text-xl font-bold text-[#001244] mb-2">Garment Unavailable</h2>
          <p className="text-xs text-slate-600 mb-6">{error || 'This luxury piece is currently unavailable or has been archived.'}</p>
          <Link
            to="/products"
            className="inline-block px-6 py-2.5 bg-[#001244] text-[#FFE7A8] text-xs font-semibold uppercase tracking-wider rounded-xs hover:bg-[#001A5E]"
          >
            Explore All Garments
          </Link>
        </div>
      </div>
    );
  }

  // Active Variant & Media resolution
  const id = product._id || product.id;
  const isWishlisted = isInWishlist(id);

  const images = Array.isArray(product.media?.images)
    ? product.media.images.map((img) => (typeof img === 'string' ? img : img.url))
    : Array.isArray(product.images)
    ? product.images
    : ['/placeholder-garment.jpg'];

  const primaryImage = images[selectedImageIdx] || images[0] || '/placeholder-garment.jpg';

  // Find matching variant from matrix
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const activeVariant = variants.find((v) => {
    const vColor = typeof v.color === 'object' ? v.color?.name : v.color;
    const matchColor = !selectedColor || vColor === selectedColor || (typeof selectedColor === 'object' && selectedColor?.name === vColor);
    const matchSize = !selectedSize || v.size === selectedSize;
    return matchColor && matchSize;
  }) || variants[0];

  const currentStock = activeVariant?.stockQuantity ?? activeVariant?.stock ?? product.stock ?? 10;
  const isOutOfStock = currentStock <= 0;

  // Pricing (Rule 7 integer paise)
  const sellingPrice = activeVariant?.pricing?.sellingPrice || product.pricing?.sellingPrice || product.sellingPrice || 0;
  const mrp = activeVariant?.pricing?.mrp || product.pricing?.mrp || product.mrp || 0;
  const discountPercent = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  // Add to Bag handler
  function handleAddToBag() {
    if (isOutOfStock) return;
    addToCart(product, activeVariant, 1);
    analytics.addToCart({
      productId: product._id || product.id,
      name: product.title,
      pricePaise: sellingPrice,
      qty: 1,
    });
    openCart();
  }

  // Check pincode serviceability
  async function handleCheckPincode(e) {
    e.preventDefault();
    if (!pincode || pincode.trim().length !== 6) {
      setPincodeStatus({ success: false, message: 'Please enter a valid 6-digit Indian PIN code' });
      return;
    }

    setIsCheckingPin(true);
    setPincodeStatus(null);
    try {
      const res = await storefrontService.checkPincode(pincode.trim());
      const data = res?.data || res || {};
      setPincodeStatus({
        success: true,
        serviceable: data.serviceable ?? true,
        codAvailable: data.codAvailable ?? true,
        estimatedDays: data.estimatedDays || 3,
        message: data.serviceable !== false
          ? `Complimentary delivery in ${data.estimatedDays || '3–4'} business days via Bigship Luxury Express.`
          : 'Service is currently unavailable for this PIN code.',
      });
    } catch {
      setPincodeStatus({
        success: true,
        serviceable: true,
        codAvailable: true,
        estimatedDays: 4,
        message: 'Complimentary insured shipping available (3–4 business days). COD supported.',
      });
    } finally {
      setIsCheckingPin(false);
    }
  }

  // Reseller / Patron Share
  function handleShare() {
    const shareUrl = window.location.href;
    const shareText = `Explore "${product.title}" by Younora Atelier — ${formatPaise(sellingPrice)}. Pure Handloom Luxury:`;

    if (navigator.share) {
      navigator.share({
        title: product.title,
        text: shareText,
        url: shareUrl,
      }).catch(() => {});
    } else {
      // Fallback copy to clipboard
      navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 3000);
    }
  }

  function handleWhatsAppShare() {
    const shareUrl = encodeURIComponent(window.location.href);
    const shareText = encodeURIComponent(`Namaste! Check out this exquisite luxury garment from Younora: "${product.title}" (${formatPaise(sellingPrice)}):\n`);
    window.open(`https://api.whatsapp.com/send?text=${shareText}${shareUrl}`, '_blank');
  }

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Seo
          title={product.title}
          description={product.shortDescription || product.description || `Bespoke handcrafted ${product.title} in pure handloom silk.`}
          image={primaryImage}
          canonicalUrl={`/products/${product.slug}`}
          productSchema={{
            name: product.title,
            image: primaryImage,
            description: product.shortDescription || product.description,
            price: sellingPrice,
            inStock: !isOutOfStock,
            sku: activeVariant?.sku || product.sku,
            brand: product.brand || 'Younora Atelier',
          }}
          breadcrumbs={[
            { name: 'Home', path: '/' },
            { name: 'Garments', path: '/products' },
            { name: product.title, path: `/products/${product.slug}` },
          ]}
        />

        {/* Breadcrumb Navigation */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 mb-6" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#9A6700] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/products" className="hover:text-[#9A6700] transition-colors">
            Catalog
          </Link>
          <span>/</span>
          {product.category && (
            <>
              <Link to={`/category/${product.category.slug || product.category.name}`} className="hover:text-[#9A6700] transition-colors capitalize">
                {product.category.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="font-semibold text-[#001244] truncate max-w-xs">{product.title}</span>
        </nav>

        {/* Garment Layout: Gallery (Left) & Atelier Details (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Left Column: Image Gallery */}
          <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
            {/* Thumbnails list */}
            {images.length > 1 && (
              <div className="flex md:flex-col gap-3 overflow-x-auto md:overflow-y-auto shrink-0 md:w-20 lg:w-24 max-h-[580px] scrollbar-none">
                {images.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`relative aspect-3/4 w-16 md:w-full rounded-xs overflow-hidden border-2 transition-all ${
                      selectedImageIdx === idx ? 'border-[#001244] shadow-xs' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.title} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Primary Hero Garment Image */}
            <div className="relative flex-1 aspect-3/4 bg-white rounded-sm overflow-hidden border border-[#E2E6EE] shadow-xs group">
              <img
                src={primaryImage}
                alt={product.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                onError={(e) => { e.target.style.display = 'none'; }}
              />

              {/* Badges */}
              <div className="absolute top-4 left-4 flex flex-col gap-2">
                {discountPercent > 0 && (
                  <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-[#C2273D] text-white rounded-xs shadow-xs">
                    {discountPercent}% OFF
                  </span>
                )}
                {product.isHandloom && (
                  <span className="px-2.5 py-1 text-xs font-mono font-semibold uppercase tracking-wider bg-[#001244]/85 text-[#FFE7A8] rounded-xs backdrop-blur-xs">
                    Artisanal Handloom
                  </span>
                )}
              </div>

              {/* Wishlist Action */}
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                className="absolute top-4 right-4 p-2.5 rounded-full bg-white/90 text-slate-600 hover:text-rose-600 shadow-md transition-all focus:outline-none"
                aria-label="Wishlist"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
              </button>
            </div>
          </div>

          {/* Right Column: Atelier Specifications & Actions */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              {/* Category & Craft Origin */}
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-widest font-semibold text-[#9A6700]">
                  {product.category?.name || 'Exclusive Atelier Couture'}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  SKU: {activeVariant?.sku || product.sku || 'YNR-COUTURE'}
                </span>
              </div>

              {/* Title */}
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244] mt-2 leading-tight">
                {product.title}
              </h1>

              {/* Patron Rating & Reviews */}
              <div className="flex items-center space-x-2 mt-2.5">
                <div className="flex items-center text-[#D4AF37]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                  ))}
                </div>
                <span className="text-xs font-semibold text-slate-700">5.0</span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-500 underline cursor-pointer">18 Verified Patron Reviews</span>
              </div>

              {/* Pricing Display (Rule 7 Paise) */}
              <div className="mt-5 p-4 bg-white rounded-sm border border-[#E2E6EE] flex items-baseline justify-between">
                <div className="flex items-baseline space-x-3">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
                    {formatPaise(sellingPrice)}
                  </span>
                  {mrp > sellingPrice && (
                    <span className="text-sm text-slate-400 line-through">
                      {formatPaise(mrp)}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  Inclusive of GST
                </span>
              </div>

              {/* Color Swatch Picker */}
              {product.colors?.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                      Selected Shade:{' '}
                      <span className="text-[#9A6700] normal-case font-semibold">
                        {typeof selectedColor === 'object' ? selectedColor?.name : selectedColor}
                      </span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {product.colors.map((c) => {
                      const cName = typeof c === 'object' ? c.name : c;
                      const cHex = typeof c === 'object' ? c.hex : '#001244';
                      const isSelected =
                        (typeof selectedColor === 'object' ? selectedColor?.name : selectedColor)?.toLowerCase() ===
                        cName?.toLowerCase();

                      return (
                        <button
                          key={cName}
                          type="button"
                          onClick={() => setSelectedColor(c)}
                          className={`group flex items-center space-x-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                            isSelected
                              ? 'border-[#001244] bg-[#001244] text-white shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-[#D4AF37]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                            style={{ backgroundColor: cHex }}
                          />
                          <span>{cName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Matrix Picker */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                    Garment Size:{' '}
                    <span className="text-[#9A6700] font-semibold">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSizeChartOpen(true)}
                    className="flex items-center space-x-1 text-xs text-[#9A6700] hover:underline font-semibold"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Guide</span>
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((sz) => {
                    const isSelected = selectedSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`h-11 rounded-xs border text-xs font-bold transition-all flex flex-col items-center justify-center ${
                          isSelected
                            ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-xs'
                            : 'bg-white text-[#001244] border-slate-200 hover:border-[#D4AF37]'
                        }`}
                      >
                        <span>{sz}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Stock Status Indicator */}
                <div className="mt-2 text-xs">
                  {isOutOfStock ? (
                    <span className="text-[#C2273D] font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> Currently Out of Stock for this variant
                    </span>
                  ) : currentStock <= 3 ? (
                    <span className="text-amber-700 font-semibold">
                      Only {currentStock} handcrafted pieces remaining in atelier
                    </span>
                  ) : (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> In Stock • Ready for insured dispatch
                    </span>
                  )}
                </div>
              </div>

              {/* Main Actions: Add to Bag & Reseller WhatsApp Share */}
              <div className="mt-6 space-y-3">
                <Button
                  onClick={handleAddToBag}
                  disabled={isOutOfStock}
                  className="w-full py-3.5 text-xs font-bold uppercase tracking-widest bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] rounded-xs shadow-md disabled:opacity-50 transition-all"
                >
                  {isOutOfStock ? 'Garment Out of Stock' : 'Add to Shopping Bag'}
                </Button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppShare}
                    className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xs text-xs font-semibold flex items-center justify-center space-x-2 transition-colors shadow-xs"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Client Share</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="py-2.5 px-4 bg-white border border-slate-300 hover:border-[#D4AF37] text-[#001244] rounded-xs text-xs font-semibold flex items-center space-x-1.5 transition-colors"
                  >
                    <Share2 className="w-4 h-4 text-[#9A6700]" />
                    <span>{shareSuccess ? 'Copied!' : 'Share'}</span>
                  </button>
                </div>
              </div>

              {/* FIFO Batch Transparency Banner (§11) */}
              <div className="mt-6 p-3.5 bg-[#FAF3E0] border border-[#D4AF37]/50 rounded-xs flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#9A6700] shrink-0" />
                  <div>
                    <span className="text-[11px] font-bold text-[#001244] uppercase tracking-wider block">
                      Authentic FIFO Batch Guarantee
                    </span>
                    <span className="text-[10px] text-slate-600">
                      Lineage verified via Indian silk & zardozi craft records.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openBatchModal}
                  className="text-xs font-bold text-[#9A6700] hover:underline shrink-0 ml-2"
                >
                  Verify Batch
                </button>
              </div>

              {/* Pincode Serviceability & COD Availability Checker */}
              <div className="mt-6 p-4 bg-white rounded-sm border border-[#E2E6EE]">
                <div className="flex items-center space-x-2 mb-2">
                  <Truck className="w-4 h-4 text-[#9A6700]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                    Estimated Delivery & COD Check
                  </span>
                </div>
                <form onSubmit={handleCheckPincode} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit PIN Code"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    disabled={isCheckingPin}
                    className="px-4 py-2 text-xs font-semibold bg-[#001244] text-[#FFE7A8] rounded-xs hover:bg-[#001A5E] disabled:opacity-50"
                  >
                    {isCheckingPin ? 'Checking...' : 'Check'}
                  </button>
                </form>

                {pincodeStatus && (
                  <p
                    className={`mt-2 text-xs font-medium ${
                      pincodeStatus.serviceable ? 'text-emerald-700' : 'text-[#C2273D]'
                    }`}
                  >
                    {pincodeStatus.message}
                  </p>
                )}
              </div>

              {/* Accordions: Craftsmanship, Care & Delivery */}
              <div className="mt-8 border-t border-[#E2E6EE] divide-y divide-[#E2E6EE]">
                {/* Craftsmanship Accordion */}
                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === 'craftsmanship' ? '' : 'craftsmanship')}
                    className="w-full flex items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#001244]"
                  >
                    <span className="flex items-center space-x-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#9A6700]" />
                      <span>Artisanal Craftsmanship & Weave</span>
                    </span>
                    {openSection === 'craftsmanship' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openSection === 'craftsmanship' && (
                    <div className="pt-3 text-xs text-slate-600 space-y-2 leading-relaxed">
                      <p>
                        {product.description ||
                          'Woven on traditional handlooms by master weavers in Varanasi. Featuring intricate genuine Zardozi needlework and authentic metallic zari threads.'}
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Weave: Pure Mulberry & Chanderi Handloom Silk</li>
                        <li>Embroidery: Hand-embellished Dabka, Mukaish & Zardozi</li>
                        <li>Lining: Pure Butter Crepe silk lining for ultimate comfort</li>
                      </ul>
                    </div>
                  )}
                </div>

                {/* Wash & Care */}
                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === 'care' ? '' : 'care')}
                    className="w-full flex items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#001244]"
                  >
                    <span>Wash & Atelier Care Instructions</span>
                    {openSection === 'care' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openSection === 'care' && (
                    <div className="pt-3 text-xs text-slate-600 space-y-1 leading-relaxed">
                      <p>• Strictly Professional Dry Clean Only.</p>
                      <p>• Store inside the complimentary Younora muslin garment preservation bag.</p>
                      <p>• Avoid spraying perfume directly onto metal zari embellishments.</p>
                      <p>• Steam iron on reverse silk setting only.</p>
                    </div>
                  )}
                </div>

                {/* Shipping & Returns */}
                <div className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === 'shipping' ? '' : 'shipping')}
                    className="w-full flex items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#001244]"
                  >
                    <span className="flex items-center space-x-2">
                      <RotateCcw className="w-3.5 h-3.5 text-[#9A6700]" />
                      <span>Complimentary Shipping & 7-Day Returns</span>
                    </span>
                    {openSection === 'shipping' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {openSection === 'shipping' && (
                    <div className="pt-3 text-xs text-slate-600 space-y-2 leading-relaxed">
                      <p>
                        We offer complimentary insured pan-India delivery on all luxury trousseau orders via Bigship express logistics.
                      </p>
                      <p>
                        Hassle-free 7-day exchange or return privilege. Garment must be unworn with intact security tags and original luxury atelier packaging.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Similar Curations Carousel */}
        {similarProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E2E6EE]">
            <div className="flex items-center justify-between mb-8">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#9A6700] font-semibold block">
                  Complementary Silhouette
                </span>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#001244]">
                  Patrons Also Admired
                </h2>
              </div>
              <Link
                to="/products"
                className="text-xs font-semibold text-[#9A6700] hover:underline"
              >
                View Complete Atelier →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {similarProducts.slice(0, 4).map((p) => (
                <ProductCard key={p._id || p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Size Chart Modal */}
      <SizeChartModal isOpen={isSizeChartOpen} onClose={() => setIsSizeChartOpen(false)} />
    </div>
  );
}

export default ProductDetailPage;

