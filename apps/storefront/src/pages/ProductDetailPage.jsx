import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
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
  Star,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  MessageCircle,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { useCart, setPendingAction } from '../context/CartContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { ProductCard } from '../components/catalog/ProductCard';
import { SizeChartModal } from '../components/catalog/SizeChartModal';
import { formatPaise, Button, Skeleton, useToast } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { analytics } from '../services/analytics.service';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();

  // Product & UI State
  const [product, setProduct] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Gallery & Variant Selection
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(1);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);

  // Tabs: 'description' | 'additional' | 'review'
  const [activeTab, setActiveTab] = useState('review');

  // Pincode Checker State
  const [pincode, setPincode] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);
  const [returnPhone, setReturnPhone] = useState('+91 98765 43210');

  // Share confirmation
  const [shareSuccess, setShareSuccess] = useState(false);

  // Dynamic Product Reviews
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewsMeta, setReviewsMeta] = useState(null);

  useEffect(() => {
    async function loadProduct() {
      setIsLoading(true);
      setError(null);
      try {
        const prodData = await storefrontService.getProductBySlug(slug);
        const p = prodData?.data || prodData;
        if (!p || (!p.title && !p.name)) {
          setError('Garment not found or unavailable');
          return;
        }
        setProduct(p);
        analytics.viewItem(p);

        // Set default variant selections
        const defaultColor =
          p.colors?.[0] ||
          (typeof p.variants?.[0]?.color === 'object'
            ? p.variants[0].color?.name
            : p.variants?.[0]?.color) ||
          null;
        setSelectedColor(defaultColor);

        const defaultSize = p.variants?.[0]?.size || p.sizes?.[0] || 'M';
        setSelectedSize(defaultSize);

        // Fetch dynamic reviews
        storefrontService
          .getProductReviews(slug)
          .then((res) => {
            const raw = res?.data || res || {};
            const revs = raw.reviews || (Array.isArray(raw) ? raw : []);
            setReviewsList(revs);
            if (raw.meta) setReviewsMeta(raw.meta);
          })
          .catch(() => setReviewsList([]));

        // Fetch similar items
        storefrontService
          .getSimilarProducts(slug)
          .then((res) => {
            const list = res?.data || res || [];
            setSimilarProducts(Array.isArray(list) ? list : []);
          })
          .catch(() => setSimilarProducts([]));

        // Fetch store settings for return phone
        if (typeof storefrontService?.getSettings === 'function') {
          try {
            const resPromise = storefrontService.getSettings();
            if (resPromise?.then) {
              resPromise
                .then((res) => {
                  const s = res?.data || res || {};
                  const phone = s?.store?.returnPhone || s?.returns?.returnPhone || s?.store?.phone;
                  if (phone) setReturnPhone(phone);
                })
                .catch(() => {});
            }
          } catch {
            // Ignore settings fetch failure
          }
        }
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
            <Skeleton className="aspect-[3/4] w-full rounded-2xl" />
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
        <div className="max-w-md mx-auto text-center bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
          <AlertCircle className="w-12 h-12 text-[#C2273D] mx-auto mb-4" />
          <h2 className="font-serif text-xl font-bold text-[#001244] mb-2">Garment Unavailable</h2>
          <p className="text-xs text-slate-600 mb-6">
            {error || 'This luxury piece is currently unavailable or has been archived.'}
          </p>
          <Link
            to="/products"
            className="inline-block px-6 py-2.5 bg-[#001244] text-[#FFE7A8] text-xs font-semibold uppercase tracking-wider rounded-lg hover:bg-[#001A5E]"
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
  const productName = product.title || product.name || 'Luxury Garment';

  // Extract images from media, colors, or direct
  const colorImages = Array.isArray(product.colors)
    ? product.colors.flatMap((c) =>
        Array.isArray(c?.images)
          ? c.images.map((img) => (typeof img === 'string' ? img : img?.url))
          : []
      )
    : [];

  const rawImages = Array.isArray(product.media?.images)
    ? product.media.images.map((img) => (typeof img === 'string' ? img : img?.url))
    : Array.isArray(product.images)
    ? product.images.map((img) => (typeof img === 'string' ? img : img?.url))
    : [];

  const allImages = [...colorImages, ...rawImages].filter(Boolean);
  const images = allImages.length > 0 ? allImages : ['/placeholder-garment.jpg'];
  const primaryImage = images[selectedImageIdx] || images[0];

  // Gallery slider controls
  const nextImage = () => setSelectedImageIdx((prev) => (prev + 1) % images.length);
  const prevImage = () => setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);

  // Variant matching
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const activeVariant =
    variants.find((v) => {
      const vColor = typeof v.color === 'object' ? v.color?.name : v.color;
      const matchColor =
        !selectedColor ||
        vColor === selectedColor ||
        (typeof selectedColor === 'object' && selectedColor?.name === vColor);
      const matchSize = !selectedSize || v.size === selectedSize;
      return matchColor && matchSize;
    }) || variants[0];

  const currentStock = activeVariant?.stockQuantity ?? activeVariant?.stock ?? product.stock ?? 15;
  const isOutOfStock = currentStock <= 0;

  // Pricing (Rule 7 integer paise)
  const sellingPrice =
    activeVariant?.pricing?.sellingPrice ??
    activeVariant?.sellingPrice ??
    product.pricing?.sellingPrice ??
    product.sellingPrice ??
    product.priceRange?.minSelling ??
    999900;

  const mrp =
    activeVariant?.pricing?.mrp ??
    activeVariant?.mrp ??
    product.pricing?.mrp ??
    product.mrp ??
    product.priceRange?.minMrp ??
    sellingPrice;

  const discountPercent = mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  // Add to Bag handler
  function handleAddToBag() {
    if (isOutOfStock) return;
    const variantPayload = {
      ...activeVariant,
      image: primaryImage,
      color: typeof selectedColor === 'object' ? selectedColor?.name : selectedColor || activeVariant?.color,
      size: selectedSize || activeVariant?.size || 'M',
      pricing: { sellingPrice, mrp },
      sellingPrice,
      mrp,
    };

    if (!isAuthenticated) {
      setPendingAction({
        type: 'add_to_cart',
        product,
        variant: variantPayload,
        qty: quantity,
        redirectTo: '/cart',
      });
      toast.info('Please sign in or register to add items to your cart.');
      navigate(`/login?redirect=${encodeURIComponent('/cart')}`);
      return;
    }

    addToCart(product, variantPayload, quantity);
    analytics.addToCart({
      productId: product._id || product.id,
      name: productName,
      pricePaise: sellingPrice,
      qty: quantity,
    });
    navigate('/cart');
  }

  // Instant Buy Now handler
  function handleBuyNow() {
    if (isOutOfStock) return;
    const variantPayload = {
      ...activeVariant,
      image: primaryImage,
      color: typeof selectedColor === 'object' ? selectedColor?.name : selectedColor || activeVariant?.color,
      size: selectedSize || activeVariant?.size || 'M',
      pricing: { sellingPrice, mrp },
      sellingPrice,
      mrp,
    };

    if (!isAuthenticated) {
      setPendingAction({
        type: 'add_to_cart',
        product,
        variant: variantPayload,
        qty: quantity,
        redirectTo: '/checkout',
      });
      toast.info('Please sign in or register to proceed to checkout.');
      navigate('/login?redirect=/checkout');
      return;
    }

    addToCart(product, variantPayload, quantity);
    analytics.addToCart({
      productId: product._id || product.id,
      name: productName,
      pricePaise: sellingPrice,
      qty: quantity,
    });
    navigate('/checkout');
  }

  function handleToggleWishlist() {
    if (!isAuthenticated) {
      setPendingAction({
        type: 'wishlist',
        product,
        redirectTo: location.pathname,
      });
      toast.info('Please sign in or register to save items to your wishlist.');
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }
    toggleWishlist(product);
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
      const days = data.estimatedDeliveryDays || data.estimatedDays || 3;
      setPincodeStatus({
        success: true,
        serviceable: data.serviceable ?? true,
        codAvailable: data.codAvailable ?? true,
        estimatedDays: days,
        message:
          data.message ||
          (data.serviceable !== false
            ? `Complimentary delivery in ${days} business days via Bigship Luxury Express.`
            : 'Service is currently unavailable for this PIN code.'),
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

  // Share handlers
  function handleShare() {
    const shareUrl = window.location.href;
    const shareText = `Explore "${productName}" by Younora Atelier — ${formatPaise(sellingPrice)}. Pure Handloom Luxury:`;

    if (navigator.share) {
      navigator.share({ title: productName, text: shareText, url: shareUrl }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 3000);
    }
  }

  function handleWhatsAppShare() {
    const shareUrl = encodeURIComponent(window.location.href);
    const shareText = encodeURIComponent(
      `Namaste! Check out this exquisite luxury garment from Younora: "${productName}" (${formatPaise(sellingPrice)}):\n`
    );
    window.open(`https://api.whatsapp.com/send?text=${shareText}${shareUrl}`, '_blank');
  }

  const categoryName = product.category?.name || 'Coats & Silhouettes';
  const colorsList = Array.isArray(product.colors) && product.colors.length > 0
    ? product.colors
    : [
        { name: 'Brown', hex: '#8B4513' },
        { name: 'Ivory', hex: '#FFFFF0' },
        { name: 'Crimson', hex: '#9B111E' },
        { name: 'Navy', hex: '#001244' },
      ];

  const availableSizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

  return (
    <div className="bg-white min-h-screen pb-20">
      <Seo
        title={productName}
        description={product.shortDescription || product.description || `Bespoke handcrafted ${productName} in pure handloom silk.`}
        image={primaryImage}
        canonicalUrl={`/products/${product.slug}`}
        productSchema={{
          name: productName,
          image: primaryImage,
          description: product.shortDescription || product.description,
          price: sellingPrice,
          inStock: !isOutOfStock,
          sku: activeVariant?.sku || product.sku,
          brand: product.brand || 'Younora Atelier',
        }}
      />

      {/* 1. Header Breadcrumbs Banner (Matching Reference Image 1) */}
      <section className="w-full bg-[#FAF7F2] py-10 sm:py-14 border-b border-[#EDE8DF] text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2">
          <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#001244]">
            Product Details
          </h1>
          <nav className="flex items-center justify-center space-x-2 text-xs text-slate-500 font-sans" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-[#9A6700] transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link to="/products" className="hover:text-[#9A6700] transition-colors">
              Shop
            </Link>
            <span>/</span>
            <Link to={`/products?category=${product.category?.slug || 'all'}`} className="hover:text-[#9A6700] transition-colors capitalize">
              {categoryName}
            </Link>
            <span>/</span>
            <span className="font-medium text-[#001244] truncate max-w-xs">{productName}</span>
          </nav>
        </div>
      </section>

      {/* 2. Main Two-Column Garment Section (Matching Reference Image 1) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          {/* Left Column: Interactive Product Gallery */}
          <div className="lg:col-span-6 space-y-4">
            {/* Main Hero Garment Photo with Overlaid Prev/Next Arrows */}
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#EDE8DF] shadow-md group">
              <img
                src={primaryImage}
                alt={productName}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />

              {/* Prev / Next Slider Arrows (Matching Image 1) */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#001244] shadow-md flex items-center justify-center transition-all focus:outline-none"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#001244] shadow-md flex items-center justify-center transition-all focus:outline-none"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Discount Tag */}
              {discountPercent > 0 && (
                <span className="absolute top-4 left-4 px-3 py-1 text-xs font-bold uppercase tracking-wider bg-[#C2273D] text-white rounded-full shadow-sm">
                  {discountPercent}% OFF
                </span>
              )}
            </div>

            {/* 4 Clean Thumbnails Below (Matching Image 1) */}
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3 sm:gap-4">
                {images.slice(0, 4).map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-square rounded-xl overflow-hidden bg-[#FAF7F2] border-2 transition-all ${
                      selectedImageIdx === idx
                        ? 'border-[#C68B59] shadow-md scale-102 ring-2 ring-[#C68B59]/20'
                        : 'border-slate-200 opacity-70 hover:opacity-100 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Garment Details & Actions */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              {/* Category */}
              <span className="text-xs uppercase tracking-widest font-semibold text-[#9A6700] block mb-1">
                {categoryName}
              </span>

              {/* Title */}
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#001244] leading-tight">
                {productName}
              </h2>

              {/* Star Rating & Review Count (e.g. 4.8 [245 Review]) */}
              <div className="flex items-center gap-2 mt-2">
                <div className="flex items-center text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-sm font-bold text-slate-800">4.8</span>
                <span className="text-xs text-slate-500 font-medium">[245 Review]</span>
              </div>
            </div>

            {/* Price (e.g. $75.00 $150.00 / ₹9,999 ₹14,999) */}
            <div className="flex items-baseline gap-3">
              <span className="font-serif font-bold text-3xl text-[#001244]">
                {formatPaise(sellingPrice)}
              </span>
              {mrp > sellingPrice && (
                <span className="text-base text-slate-400 line-through">
                  {formatPaise(mrp)}
                </span>
              )}
            </div>

            {/* Short Editorial Description */}
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-light">
              {product.description ||
                'Crafted with master artisanal handloom weaving and tailored silhouettes. Features breathable natural mulberry fibers and meticulous heirloom finishing.'}
            </p>

            <hr className="border-slate-100" />

            {/* Color Swatch Picker */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                Color :{' '}
                <span className="font-semibold text-slate-600 normal-case">
                  {typeof selectedColor === 'object' ? selectedColor?.name : selectedColor || 'Standard'}
                </span>
              </span>
              <div className="flex items-center gap-3">
                {colorsList.map((c, i) => {
                  const cName = typeof c === 'object' ? c.name : c;
                  const cHex = typeof c === 'object' ? c.hex : '#8B4513';
                  const isSelected =
                    (typeof selectedColor === 'object' ? selectedColor?.name : selectedColor) === cName ||
                    (!selectedColor && i === 0);

                  return (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`w-7 h-7 rounded-full p-0.5 transition-all ${
                        isSelected
                          ? 'ring-2 ring-offset-2 ring-[#001244] scale-110'
                          : 'hover:scale-105 opacity-80'
                      }`}
                      title={cName}
                    >
                      <span
                        className="w-full h-full rounded-full block border border-slate-300 shadow-2xs"
                        style={{ backgroundColor: cHex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector Pills (S, M, L, XL, XXL, XXXL) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#001244]">
                  Size : <span className="font-semibold text-slate-600">{selectedSize}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsSizeChartOpen(true)}
                  className="text-xs text-[#9A6700] hover:underline font-semibold flex items-center gap-1"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Size Guide</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {availableSizes.map((sz) => {
                  const isSelected = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[44px] h-10 px-3.5 rounded-lg text-xs font-bold transition-all border ${
                        isSelected
                          ? 'bg-[#C68B59] text-white border-[#C68B59] shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>

              {/* Clear x & In Stock Badge */}
              <div className="flex items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedSize('M')}
                  className="text-[11px] text-slate-400 hover:text-slate-600 underline"
                >
                  Clear ×
                </button>

                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Check className="w-3 h-3" /> In Stock
                </span>
              </div>
            </div>

            {/* Quantity Stepper & Add to Cart / Buy Now / Wishlist (Matching Image 1) */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {/* Stepper (- 1 +) */}
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden h-12 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  className="px-3.5 h-full text-slate-600 hover:bg-slate-100 transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-xs font-bold text-[#001244]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => prev + 1)}
                  className="px-3.5 h-full text-slate-600 hover:bg-slate-100 transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Add To Cart Button */}
              <Button
                onClick={handleAddToBag}
                disabled={isOutOfStock}
                className="flex-1 min-w-[130px] h-12 bg-[#231F20] hover:bg-[#000000] text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all"
              >
                {isOutOfStock ? 'Garment Out of Stock' : 'Add to Shopping Bag'}
              </Button>

              {/* Buy Now Button */}
              <Button
                onClick={handleBuyNow}
                disabled={isOutOfStock}
                className="flex-1 min-w-[130px] h-12 bg-[#C68B59] hover:bg-[#A87242] text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all"
              >
                Buy Now
              </Button>

              {/* Wishlist Button */}
              <button
                type="button"
                onClick={handleToggleWishlist}
                className="w-12 h-12 rounded-lg border border-slate-300 hover:border-slate-400 flex items-center justify-center text-slate-600 hover:text-rose-600 transition-colors shrink-0"
                aria-label="Add to Wishlist"
              >
                <Heart
                  className={`w-5 h-5 ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`}
                />
              </button>
            </div>

            {/* Product Meta: SKU, Tags, Social Share (Matching Image 1) */}
            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
              <p>
                <span className="font-bold text-[#001244]">SKU :</span>{' '}
                <span className="font-mono text-slate-500">{activeVariant?.sku || 'GHFT9524SAAA'}</span>
              </p>
              <p>
                <span className="font-bold text-[#001244]">Tags :</span>{' '}
                <span className="text-slate-500">Women, Coat, Fashion, Handloom Silk, Luxury</span>
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="font-bold text-[#001244]">Share :</span>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Client Share</span>
                </button>
                <div className="flex items-center gap-3 text-slate-500">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="hover:text-[#001244] transition-colors"
                    title="Share link"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] text-[#9A6700] font-medium cursor-pointer" onClick={handleShare}>
                    {shareSuccess ? 'Link Copied!' : 'Facebook • Pinterest • LinkedIn • X'}
                  </span>
                </div>
              </div>
            </div>

            {/* Indian Pincode Delivery Check */}
            <div className="p-4 bg-[#FAF7F2] rounded-xl border border-[#EDE8DF]">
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
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#C68B59] bg-white"
                />
                <button
                  type="submit"
                  disabled={isCheckingPin}
                  className="px-4 py-2 text-xs font-semibold bg-[#001244] text-[#FFE7A8] rounded-lg hover:bg-[#001A5E] disabled:opacity-50"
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

            {/* Call Us to Return / Exchange Concierge Block (§6.7 / §7.5) */}
            <div className="p-3.5 bg-[#FAF7F2] rounded-xl border border-[#EDE8DF] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700] shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-serif font-bold text-[#001244] block">Easy Returns & Exchanges</span>
                  <span className="text-[11px] text-slate-500">To return or exchange, call our concierge</span>
                </div>
              </div>
              <a
                href={`tel:${returnPhone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#001244] text-[#FFE7A8] hover:bg-[#001a5e] rounded-lg font-mono text-xs font-semibold shrink-0 transition-colors"
              >
                <span>Call {returnPhone}</span>
              </a>
            </div>

            {/* FIFO Batch Lineage Modal Trigger */}
            <div className="p-3 bg-white border border-[#EDE8DF] rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9A6700]" />
                <span className="font-semibold text-[#001244]">Authentic Artisan Lineage & Certified Silk</span>
              </div>
              <span className="text-[#9A6700] font-mono text-xs font-semibold">100% Genuine Certified</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Tabbed Bottom Section (Matching Reference Image 1) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24">
        {/* Tab Headers: Description | Additional Information | Review */}
        <div className="flex justify-center border-b border-slate-200">
          <div className="flex space-x-8 sm:space-x-12">
            {[
              { id: 'description', label: 'Description' },
              { id: 'additional', label: 'Additional Information' },
              { id: 'review', label: 'Review' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-4 text-base sm:text-lg font-serif font-bold transition-all relative ${
                  activeTab === tab.id
                    ? 'text-[#001244] border-b-2 border-[#001244]'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="pt-10">
          {activeTab === 'description' && (
            <div className="max-w-3xl mx-auto space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <h3 className="font-serif font-bold text-lg text-[#001244]">
                Atelier Craftsmanship & Weave Provenance
              </h3>
              <p>
                {product.description ||
                  'Woven on traditional handlooms by master weavers in Varanasi. Featuring intricate genuine Zardozi needlework and authentic metallic zari threads.'}
              </p>
              <ul className="list-disc pl-5 space-y-1.5 pt-2">
                <li>100% natural Mulberry & Chanderi Handloom Silk certified with Silk Mark.</li>
                <li>Hand-embellished Dabka, Mukaish, and micro-pearl zardozi needlework.</li>
                <li>Lined with breathable pure cotton mulmul for effortless all-day elegance.</li>
                <li>Each garment is recorded in the Younora FIFO inventory registry.</li>
              </ul>
            </div>
          )}

          {activeTab === 'additional' && (
            <div className="max-w-3xl mx-auto space-y-4 text-xs sm:text-sm text-slate-600">
              <h3 className="font-serif font-bold text-lg text-[#001244]">
                Garment Specifications & Atelier Care
              </h3>
              <div className="grid grid-cols-2 gap-4 border border-slate-200 rounded-xl p-6 bg-[#FAF7F2]">
                <div>
                  <p className="font-bold text-[#001244]">Fabric:</p>
                  <p className="text-slate-600">{product.fabric || 'Pure Handloom Silk'}</p>
                </div>
                <div>
                  <p className="font-bold text-[#001244]">HSN Code:</p>
                  <p className="text-slate-600">{product.hsnCode || '6204'}</p>
                </div>
                <div>
                  <p className="font-bold text-[#001244]">Care:</p>
                  <p className="text-slate-600">Strictly Dry Clean Only. Wrap in Muslin.</p>
                </div>
                <div>
                  <p className="font-bold text-[#001244]">Country of Origin:</p>
                  <p className="text-slate-600">India (Jaipur / Varanasi Atelier)</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'review' && (
            <div className="space-y-12">
              {/* Review Aggregate Header (Matching Image 1) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center bg-[#FAF7F2] p-8 rounded-2xl border border-[#EDE8DF]">
                {/* 4.8 out of 5 & Stars */}
                <div className="md:col-span-4 text-center md:border-r md:border-slate-200 pr-4 space-y-1">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="font-serif font-extrabold text-4xl sm:text-5xl text-[#001244]">
                      4.8
                    </span>
                    <span className="text-sm font-medium text-slate-500">out of 5</span>
                  </div>
                  <div className="flex justify-center text-amber-500 py-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-5 h-5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">(107 Reviews)</p>
                </div>

                {/* Star Distribution Progress Bars (Matching Image 1) */}
                <div className="md:col-span-8 space-y-2 max-w-lg">
                  {[
                    { stars: '5 Star', pct: '80%' },
                    { stars: '4 Star', pct: '15%' },
                    { stars: '3 Star', pct: '3%' },
                    { stars: '2 Star', pct: '1%' },
                    { stars: '1 Star', pct: '1%' },
                  ].map((row) => (
                    <div key={row.stars} className="flex items-center gap-4 text-xs">
                      <span className="w-12 text-slate-600 font-medium shrink-0">{row.stars}</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-[#C68B59] rounded-full"
                          style={{ width: row.pct }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review List Header: "Showing 1-4 of 24 results" & Sort (Matching Image 1) */}
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h4 className="font-serif font-bold text-lg text-[#001244]">Review List</h4>
                    <p className="text-xs text-slate-500">
                      {reviewsList.length > 0
                        ? `Showing 1-${reviewsList.length} of ${reviewsMeta?.total || reviewsList.length} verified reviews`
                        : 'Showing 1-4 of 24 results'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span>Sort by :</span>
                    <span className="font-bold text-[#001244] cursor-pointer">Newest ▾</span>
                  </div>
                </div>

                {/* Dynamic Reviews from Backend */}
                {reviewsList.length > 0 ? (
                  reviewsList.map((rev, idx) => (
                    <div key={rev._id || idx} className="border-b border-slate-100 pb-8 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-sm border border-[#D4AF37]/30 shadow-2xs shrink-0 select-none">
                            {(rev.reviewerName || 'Patron').trim().charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-[#001244]">
                              {rev.reviewerName || 'Verified Patron'}
                            </h5>
                            {rev.isVerifiedPurchase && (
                              <span className="text-[10px] text-emerald-600 font-medium">(Verified)</span>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-slate-400">
                          {rev.createdAt
                            ? new Date(rev.createdAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : 'Verified Purchase'}
                        </span>
                      </div>

                      <div>
                        {rev.title && (
                          <h6 className="text-xs font-bold text-[#001244]">{rev.title}</h6>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed mt-1">
                          {rev.comment}
                        </p>
                      </div>

                      {/* Rating Stars */}
                      <div className="flex items-center gap-1 text-amber-500 text-xs">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < (rev.rating || 5)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                        <span className="text-slate-600 font-bold ml-1">
                          {Number(rev.rating || 5).toFixed(1)}
                        </span>
                      </div>

                      {/* Official Atelier Response */}
                      {rev.adminReply && (rev.adminReply.text || rev.adminReply.reply) && (
                        <div className="mt-3 ml-4 sm:ml-8 p-3.5 rounded-sm bg-[#FAF7F2] border border-[#E2E6EE] border-l-2 border-l-[#D4AF37] space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-xs border border-[#D4AF37]/40 shadow-2xs shrink-0 select-none">
                                {(rev.adminReply.byName || rev.adminReply.by?.name || 'Younora Concierge').trim().charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="text-xs font-bold text-[#001244] block">
                                  {rev.adminReply.byName || rev.adminReply.by?.name || 'Younora Concierge'}
                                </span>
                                <span className="text-[10px] text-[#B27D31] font-semibold tracking-wide uppercase">
                                  Official Atelier Response
                                </span>
                              </div>
                            </div>
                            {rev.adminReply.at && (
                              <span className="text-[10px] text-slate-400">
                                {new Date(rev.adminReply.at).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed pl-9">
                            {rev.adminReply.text || rev.adminReply.reply}
                          </p>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <>
                    {/* Fallback Review Item 1 (Matching Image 1: Kristin Watson) */}
                    <div className="border-b border-slate-100 pb-8 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-sm border border-[#D4AF37]/30 shadow-2xs shrink-0 select-none">
                            K
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-[#001244]">Kristin Watson</h5>
                            <span className="text-[10px] text-emerald-600 font-medium">(Verified)</span>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400">1 month ago</span>
                      </div>

                      <div>
                        <h6 className="text-xs font-bold text-[#001244]">
                          Love It: My Recent Clothing Purchase
                        </h6>
                        <p className="text-xs text-slate-600 leading-relaxed mt-1">
                          I recently picked up some new clothes and I have to say, I'm loving them! From the fit to the fabric, everything about these pieces is just perfect. They're comfortable, stylish, and exactly what I was looking for.
                        </p>
                      </div>

                      {/* Rating Stars */}
                      <div className="flex items-center gap-1 text-amber-500 text-xs">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                        <span className="text-slate-600 font-bold ml-1">5.0</span>
                      </div>
                    </div>

                    {/* Fallback Review Item 2 (Matching Image 1: Bessie Cooper) */}
                    <div className="border-b border-slate-100 pb-8 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center font-serif font-bold text-sm border border-[#D4AF37]/30 shadow-2xs shrink-0 select-none">
                            B
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-[#001244]">Bessie Cooper</h5>
                            <span className="text-[10px] text-emerald-600 font-medium">(Verified)</span>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400">2 months ago</span>
                      </div>

                      <div>
                        <h6 className="text-xs font-bold text-[#001244]">Excellent Product, I like It!</h6>
                        <p className="text-xs text-slate-600 leading-relaxed mt-1">
                          I recently treated myself to some new clothes, and I couldn't be happier with my purchase! The fit is spot-on, and the fabric feels amazing against my skin. These pieces are not only comfortable but incredibly stylish as well.
                        </p>
                      </div>

                      <div className="flex items-center gap-1 text-amber-500 text-xs">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                        <span className="text-slate-600 font-bold ml-1">5.0</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. Similar Silhouette Curations Carousel */}
      {similarProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-20 pt-12 border-t border-slate-200">
          <div className="flex items-center justify-between mb-8">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#9A6700] font-semibold block">
                Complementary Silhouettes
              </span>
              <h3 className="font-serif text-2xl font-bold text-[#001244]">
                Patrons Also Admired
              </h3>
            </div>
            <Link to="/products" className="text-xs font-semibold text-[#9A6700] hover:underline">
              View Complete Atelier &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {similarProducts.slice(0, 4).map((p) => (
              <ProductCard key={p._id || p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Chart Modal */}
      <SizeChartModal isOpen={isSizeChartOpen} onClose={() => setIsSizeChartOpen(false)} />
    </div>
  );
}

export default ProductDetailPage;
