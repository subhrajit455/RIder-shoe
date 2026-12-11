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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  Loader2,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { useCart, setPendingAction } from '../context/CartContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { ProductCard } from '../components/catalog/ProductCard';
import { SizeChartModal } from '../components/catalog/SizeChartModal';
import { SizeSelectionModal } from '../components/catalog/SizeSelectionModal';
import { ConfettiPop } from '../components/common/ConfettiPop';
import { formatPaise, Button, Skeleton, useToast } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';
import { getPublicShareUrl } from '../utils/androidApp';
import { analytics } from '../services/analytics.service';

// Helper functions for Color matching and derivation
function getColorName(col) {
  if (!col) return '';
  if (typeof col === 'string') return col.trim();
  return (col.name || col.label || col.color || '').trim();
}

function getColorHex(col) {
  if (!col) return '#C68B59';
  if (typeof col === 'object') {
    return col.hex || col.code || col.colorHex || '#C68B59';
  }
  return '#C68B59';
}

function isSameColor(c1, c2) {
  const n1 = getColorName(c1).toLowerCase();
  const n2 = getColorName(c2).toLowerCase();
  if (!n1 || !n2) return false;
  return n1 === n2;
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const { addToCart, updateQty, toggleWishlist, isInWishlist, cart } = useCart();

  // Product & UI State
  const [product, setProduct] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Gallery & Variant Selection
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const [isSizePopupOpen, setIsSizePopupOpen] = useState(false);
  const [sizeActionIntent, setSizeActionIntent] = useState('add_to_bag'); // 'add_to_bag' | 'buy_now'
  const [sizeErrorHighlight, setSizeErrorHighlight] = useState(false);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [addToBagState, setAddToBagState] = useState('idle'); // 'idle' | 'loading' | 'added'

  // Tabs: 'description' | 'additional'
  const [activeTab, setActiveTab] = useState('description');

  // Pincode Checker State
  const [pincode, setPincode] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);
  const [returnPhone, setReturnPhone] = useState('+91 99337 72229');

  // Share confirmation
  const [shareSuccess, setShareSuccess] = useState(false);

  // Dynamic Product Reviews
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewsMeta, setReviewsMeta] = useState(null);
  const [reviewSort, setReviewSort] = useState('newest');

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

        // Set default variant selections (respecting ?color= query param)
        const queryParams = typeof window !== 'undefined' ? new window.URLSearchParams(location.search) : null;
        const queryColorName = queryParams ? queryParams.get('color') : null;

        let defaultColor = null;
        if (queryColorName && Array.isArray(p.colors)) {
          defaultColor = p.colors.find(
            (c) => (typeof c === 'object' ? c.name : c).trim().toLowerCase() === queryColorName.trim().toLowerCase()
          );
        }
        if (!defaultColor && queryColorName && Array.isArray(p.variants)) {
          const matchingV = p.variants.find((v) => {
            const vCol = v.color?.name || (typeof v.color === 'string' ? v.color : '') || '';
            return vCol.trim().toLowerCase() === queryColorName.trim().toLowerCase();
          });
          if (matchingV) defaultColor = matchingV.color;
        }

        if (!defaultColor) {
          defaultColor =
            p.colors?.[0] ||
            (typeof p.variants?.[0]?.color === 'object'
              ? p.variants[0].color?.name
              : p.variants?.[0]?.color) ||
            null;
        }
        setSelectedColor(defaultColor);

        const variantSizes = Array.isArray(p.variants)
          ? Array.from(new Set(p.variants.map((v) => v?.size).filter(Boolean)))
          : [];
        if (variantSizes.length === 1 && variantSizes[0].toUpperCase() === 'FREE SIZE') {
          setSelectedSize(variantSizes[0]);
        } else {
          setSelectedSize(null);
        }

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
                .catch(() => { });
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

  // Reset image slider when selected color changes
  useEffect(() => {
    setSelectedImageIdx(0);
  }, [selectedColor]);

  // Synchronize color selection when ?color= changes in URL search params
  useEffect(() => {
    if (!product) return;
    const queryParams = typeof window !== 'undefined' ? new window.URLSearchParams(location.search) : null;
    const queryColorName = queryParams ? queryParams.get('color') : null;
    if (!queryColorName) return;

    let matchingColor = null;
    if (Array.isArray(product.colors)) {
      matchingColor = product.colors.find(
        (c) => (typeof c === 'object' ? c.name : c).trim().toLowerCase() === queryColorName.trim().toLowerCase()
      );
    }
    if (!matchingColor && Array.isArray(product.variants)) {
      const matchingV = product.variants.find((v) => {
        const vCol = v.color?.name || (typeof v.color === 'string' ? v.color : '') || '';
        return vCol.trim().toLowerCase() === queryColorName.trim().toLowerCase();
      });
      if (matchingV) matchingColor = matchingV.color;
    }
    if (matchingColor) {
      setSelectedColor(matchingColor);
    }
  }, [location.search, product]);

  // Derive unique colors list from product.colors or product.variants
  const colorsList = React.useMemo(() => {
    if (Array.isArray(product?.colors) && product.colors.length > 0) {
      return product.colors;
    }
    if (Array.isArray(product?.variants) && product.variants.length > 0) {
      const seen = new Set();
      const derived = [];
      product.variants.forEach((v) => {
        const cName = getColorName(v.color);
        if (cName && !seen.has(cName.toLowerCase())) {
          seen.add(cName.toLowerCase());
          derived.push({
            name: cName,
            hex: getColorHex(v.color),
            batchNo: v.batchNo || '',
          });
        }
      });
      if (derived.length > 0) return derived;
    }
    return [];
  }, [product]);

  // Derive dynamic custom sizes from variants and product.sizes
  const availableSizes = React.useMemo(() => {
    const sizeSet = new Set();
    const orderedSizes = [];

    // 1. Explicit sizes from product.sizes array
    if (Array.isArray(product?.sizes) && product.sizes.length > 0) {
      product.sizes.forEach((sz) => {
        const szStr = typeof sz === 'string' ? sz.trim() : String(sz?.name || sz || '').trim();
        if (szStr && !sizeSet.has(szStr.toUpperCase())) {
          sizeSet.add(szStr.toUpperCase());
          orderedSizes.push(szStr);
        }
      });
    }

    // 2. Sizes configured across variants
    if (Array.isArray(product?.variants) && product.variants.length > 0) {
      product.variants.forEach((v) => {
        if (v?.size) {
          const szStr = String(v.size).trim();
          if (szStr && !sizeSet.has(szStr.toUpperCase())) {
            sizeSet.add(szStr.toUpperCase());
            orderedSizes.push(szStr);
          }
        }
      });
    }

    if (orderedSizes.length > 0) {
      return orderedSizes;
    }

    // Default fallback if neither variants nor custom sizes are configured
    return ['FREE SIZE'];
  }, [product]);

  // Variant resolution & stock calculations (evaluated at top level to ensure hook order consistency)
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const colorVariants = selectedColor
    ? variants.filter((v) => isSameColor(v.color, selectedColor))
    : variants;
  const matchingVariant = selectedSize
    ? colorVariants.find(
      (v) =>
        v.size === selectedSize ||
        String(v.size).toUpperCase() === String(selectedSize).toUpperCase()
    ) || null
    : null;
  const activeVariant =
    matchingVariant ||
    (colorVariants.length > 0
      ? colorVariants.find((v) => (v.stockQuantity ?? v.stock ?? 0) > 0) || colorVariants[0]
      : (!selectedColor && variants.length > 0 ? variants[0] : null));

  const { activeCartItem, inCartQty } = React.useMemo(() => {
    if (!product || !Array.isArray(cart) || cart.length === 0) {
      return { activeCartItem: null, inCartQty: 0 };
    }
    const prodId = String(product._id || product.id || '');
    const matchingItems = cart.filter((item) => {
      const itemProdId = String(item.productId || item._id || item.id || '');
      if (prodId && itemProdId === prodId) return true;
      if (product.slug && item.slug && item.slug === product.slug) return true;
      return false;
    });
    if (matchingItems.length === 0) {
      return { activeCartItem: null, inCartQty: 0 };
    }

    if (selectedSize) {
      const selectedSizeUpper = String(selectedSize).toUpperCase();
      const variantMatch = matchingItems.filter((item) => {
        if (matchingVariant?._id && item.variantId && String(item.variantId) === String(matchingVariant._id)) {
          return true;
        }
        const sizeMatch = String(item.size || '').toUpperCase() === selectedSizeUpper;
        const colorMatch = !selectedColor || !item.color || isSameColor(item.color, selectedColor);
        return sizeMatch && colorMatch;
      });
      return {
        activeCartItem: variantMatch[0] || null,
        inCartQty: variantMatch.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
      };
    }

    return {
      activeCartItem: matchingItems[0] || null,
      inCartQty: matchingItems.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
    };
  }, [product, cart, selectedSize, selectedColor, matchingVariant]);
  const isInCart = inCartQty > 0;
  const displayedQty = isInCart ? inCartQty : quantity;

  const colorTotalStock = variants.length === 0
    ? (product?.stock ?? 15)
    : colorVariants.reduce((sum, v) => sum + (v.stockQuantity ?? v.stock ?? 0), 0);

  const currentStock = !product
    ? 0
    : variants.length === 0
      ? (product.stock ?? 15)
      : colorVariants.length === 0
        ? 0
        : selectedSize
          ? (matchingVariant ? (matchingVariant.stockQuantity ?? matchingVariant.stock ?? 0) : 0)
          : colorTotalStock;

  // Clamp selected quantity to available stock (must remain top-level hook before early returns)
  useEffect(() => {
    if (currentStock > 0 && quantity > currentStock) {
      setQuantity(currentStock);
    }
  }, [currentStock, quantity]);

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
          <h2 className="  text-xl font-bold text-[#001244] mb-2">Garment Unavailable</h2>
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

  // 1. Color-Specific Images: Strictly display the images of the selected color
  const currentColorObj = Array.isArray(product.colors)
    ? product.colors.find((c) => isSameColor(c, selectedColor))
    : null;

  const colorImages = Array.isArray(currentColorObj?.images)
    ? currentColorObj.images
      .map((img) => (typeof img === 'string' ? img : img?.url))
      .filter(Boolean)
    : [];

  const variantColorImages = variants
    .filter((v) => isSameColor(v.color, selectedColor))
    .flatMap((v) => {
      const list = [];
      if (v.image) list.push(typeof v.image === 'string' ? v.image : v.image?.url);
      if (Array.isArray(v.images)) {
        v.images.forEach((img) => list.push(typeof img === 'string' ? img : img?.url));
      }
      return list;
    })
    .filter(Boolean);

  const generalImages = Array.isArray(product.media?.images)
    ? product.media.images.map((img) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
    : Array.isArray(product.images)
      ? product.images.map((img) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
      : [];

  const allColorImages = Array.isArray(product.colors)
    ? product.colors.flatMap((c) =>
      Array.isArray(c?.images)
        ? c.images.map((img) => (typeof img === 'string' ? img : img?.url))
        : []
    ).filter(Boolean)
    : [];

  // Strictly prefer selected color's images, fallback to general product images
  const images = colorImages.length > 0
    ? colorImages
    : variantColorImages.length > 0
      ? variantColorImages
      : generalImages.length > 0
        ? generalImages
        : allColorImages.length > 0
          ? allColorImages
          : ['/placeholder-garment.jpg'];

  const primaryImage = images[selectedImageIdx] || images[0];

  // Gallery slider controls
  const nextImage = () => setSelectedImageIdx((prev) => (prev + 1) % images.length);
  const prevImage = () => setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);

  // Garment is out of stock if:
  // 1) Product has variants but selected color has NO variants defined or defined with 0 stock
  // 2) The currently evaluated stock is <= 0
  const isOutOfStock = variants.length > 0
    ? (colorVariants.length === 0 || currentStock <= 0)
    : (product.stock !== undefined && product.stock <= 0);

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

  // Helper: Find variant matching selected color & size. NEVER return a different color's variant!
  function getVariantForSize(sizeName) {
    if (!sizeName) return activeVariant;
    const found = colorVariants.find((v) => {
      return (
        v.size === sizeName || String(v.size).toUpperCase() === String(sizeName).toUpperCase()
      );
    });
    // Strictly return the variant of the chosen color or null
    return found || null;
  }

  // Size-stock map for the selected color to pass down to modals and pills
  const sizeStockMap = variants.length === 0
    ? null
    : availableSizes.reduce((map, sz) => {
      const v = colorVariants.find(
        (cv) => cv.size === sz || String(cv.size).toUpperCase() === String(sz).toUpperCase()
      );
      const stock = v ? (v.stockQuantity ?? v.stock ?? 0) : 0;
      map[sz] = stock;
      map[String(sz).toUpperCase()] = stock;
      return map;
    }, {});

  // Handle color selection: switch color, reset gallery, and check size validity
  const handleColorSelect = (colorItem) => {
    setSelectedColor(colorItem);
    setSelectedImageIdx(0);

    if (variants.length > 0) {
      const newColorVariants = variants.filter((v) => isSameColor(v.color, colorItem));

      if (selectedSize) {
        const isOfferedInNewColor = newColorVariants.some(
          (v) =>
            (v.size === selectedSize || String(v.size).toUpperCase() === String(selectedSize).toUpperCase()) &&
            (v.stockQuantity ?? v.stock ?? 0) > 0
        );

        if (!isOfferedInNewColor) {
          const firstInStockInNewColor = availableSizes.find((sz) =>
            newColorVariants.some(
              (v) =>
                (v.size === sz || String(v.size).toUpperCase() === String(sz).toUpperCase()) &&
                (v.stockQuantity ?? v.stock ?? 0) > 0
            )
          );
          setSelectedSize(firstInStockInNewColor || null);
        }
      }
    }
  };

  // Add to Bag handler with Confetti Pop Micro-Interaction
  function handleAddToBag(sizeOverride = null) {
    if (addToBagState !== 'idle') return;

    if (isOutOfStock) {
      toast.warning(
        selectedSize
          ? `Size ${selectedSize} is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
          : `This garment is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
      );
      return;
    }

    const finalSize = typeof sizeOverride === 'string' ? sizeOverride : selectedSize;
    if (availableSizes.length > 0 && !finalSize) {
      setSizeErrorHighlight(true);
      setTimeout(() => setSizeErrorHighlight(false), 3000);
      setSizeActionIntent('add_to_bag');
      setIsSizePopupOpen(true);
      return;
    }
    if (typeof sizeOverride === 'string' && sizeOverride !== selectedSize) {
      setSelectedSize(sizeOverride);
    }

    const targetVariant = getVariantForSize(finalSize);

    // Guard: Variant must belong to the chosen color and have stock
    if (variants.length > 0) {
      if (!targetVariant) {
        toast.warning(
          `Size ${finalSize || 'selected'} is not available in ${getColorName(selectedColor) || 'this color'}.`
        );
        return;
      }
      const vStock = targetVariant.stockQuantity ?? targetVariant.stock ?? 0;
      if (vStock <= 0) {
        toast.warning(
          `Size ${finalSize || 'selected'} is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
        );
        return;
      }
      if (quantity > vStock) {
        toast.warning(
          `Only ${vStock} ${vStock === 1 ? 'unit is' : 'units are'} available in stock for Size ${finalSize}.`
        );
        return;
      }

      // Check current in-cart quantity for this variant
      const inCartItem = cart.find(
        (i) =>
          (targetVariant._id && String(i.variantId) === String(targetVariant._id)) ||
          (targetVariant.sku && i.sku === targetVariant.sku) ||
          (String(i.productId) === String(product._id || product.id) &&
            String(i.color || '').toLowerCase() === String(getColorName(selectedColor) || '').toLowerCase() &&
            String(i.size || '').toLowerCase() === String(finalSize).toLowerCase())
      );
      const inCartQty = inCartItem ? (inCartItem.qty || 0) : 0;
      if (inCartQty + quantity > vStock) {
        toast.warning(
          inCartQty > 0
            ? `Cannot add ${quantity} more. You already have ${inCartQty} in your bag and only ${vStock} ${vStock === 1 ? 'is' : 'are'} in stock.`
            : `Only ${vStock} ${vStock === 1 ? 'unit is' : 'units are'} available in stock.`
        );
        return;
      }
    }

    const targetSellingPrice =
      targetVariant?.pricing?.sellingPrice ??
      targetVariant?.sellingPrice ??
      sellingPrice;
    const targetMrp =
      targetVariant?.pricing?.mrp ??
      targetVariant?.mrp ??
      mrp;

    const variantPayload = {
      ...(targetVariant || {}),
      image: primaryImage,
      color: typeof selectedColor === 'object' ? selectedColor?.name : selectedColor || targetVariant?.color,
      size: finalSize || targetVariant?.size || 'Standard',
      pricing: { sellingPrice: targetSellingPrice, mrp: targetMrp },
      sellingPrice: targetSellingPrice,
      mrp: targetMrp,
      stock: targetVariant?.stockQuantity ?? targetVariant?.stock ?? currentStock,
      availableStock: targetVariant?.stockQuantity ?? targetVariant?.stock ?? currentStock,
    };

    if (!isAuthenticated) {
      setPendingAction({
        type: 'add_to_cart',
        product,
        variant: variantPayload,
        qty: quantity,
        redirectTo: location.pathname,
      });
      toast.info('Please sign in or register to add items to your cart.');
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }

    // 1. Shrink into spinner
    setAddToBagState('loading');

    Promise.resolve(addToCart(product, variantPayload, quantity))
      .then((res) => {
        if (res === false) {
          setAddToBagState('idle');
          return;
        }
        analytics.addToCart({
          productId: product._id || product.id,
          name: productName,
          pricePaise: targetSellingPrice,
          qty: quantity,
        });
        setAddToBagState('added');
        toast.success(
          `${productName} (Color: ${getColorName(selectedColor) || 'Standard'}, Size: ${finalSize || 'Standard'}) added to your bag.`
        );

        setTimeout(() => {
          setAddToBagState('idle');
        }, 1800);
      })
      .catch(() => {
        setAddToBagState('idle');
      });
  }

  // Instant Buy Now handler
  function handleBuyNow(sizeOverride = null) {
    if (isOutOfStock) {
      toast.warning(
        selectedSize
          ? `Size ${selectedSize} is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
          : `This garment is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
      );
      return;
    }

    const finalSize = typeof sizeOverride === 'string' ? sizeOverride : selectedSize;
    if (availableSizes.length > 0 && !finalSize) {
      setSizeErrorHighlight(true);
      setTimeout(() => setSizeErrorHighlight(false), 3000);
      setSizeActionIntent('buy_now');
      setIsSizePopupOpen(true);
      return;
    }
    if (typeof sizeOverride === 'string' && sizeOverride !== selectedSize) {
      setSelectedSize(sizeOverride);
    }

    const targetVariant = getVariantForSize(finalSize);

    if (variants.length > 0) {
      if (!targetVariant) {
        toast.warning(
          `Size ${finalSize || 'selected'} is not available in ${getColorName(selectedColor) || 'this color'}.`
        );
        return;
      }
      const vStock = targetVariant.stockQuantity ?? targetVariant.stock ?? 0;
      if (vStock <= 0) {
        toast.warning(
          `Size ${finalSize || 'selected'} is currently out of stock in ${getColorName(selectedColor) || 'this color'}.`
        );
        return;
      }
      if (quantity > vStock) {
        toast.warning(
          `Only ${vStock} ${vStock === 1 ? 'unit is' : 'units are'} available in stock for Size ${finalSize}.`
        );
        return;
      }
    }

    const targetSellingPrice =
      targetVariant?.pricing?.sellingPrice ??
      targetVariant?.sellingPrice ??
      sellingPrice;
    const targetMrp =
      targetVariant?.pricing?.mrp ??
      targetVariant?.mrp ??
      mrp;

    const variantPayload = {
      ...(targetVariant || {}),
      image: primaryImage,
      color: typeof selectedColor === 'object' ? selectedColor?.name : selectedColor || targetVariant?.color,
      size: finalSize || targetVariant?.size || 'Standard',
      pricing: { sellingPrice: targetSellingPrice, mrp: targetMrp },
      sellingPrice: targetSellingPrice,
      mrp: targetMrp,
      stock: targetVariant?.stockQuantity ?? targetVariant?.stock ?? currentStock,
      availableStock: targetVariant?.stockQuantity ?? targetVariant?.stock ?? currentStock,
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

    Promise.resolve(addToCart(product, variantPayload, quantity))
      .then((res) => {
        if (res === false) return;
        analytics.addToCart({
          productId: product._id || product.id,
          name: productName,
          pricePaise: targetSellingPrice,
          qty: quantity,
        });
        navigate('/checkout');
      })
      .catch(() => {
        // Handled by toast
      });
  }

  function handleConfirmSizeFromModal(chosenSize) {
    setSelectedSize(chosenSize);
    setIsSizePopupOpen(false);
    if (sizeActionIntent === 'buy_now') {
      handleBuyNow(chosenSize);
    } else {
      handleAddToBag(chosenSize);
    }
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
  async function copyShareLink(url) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setShareSuccess(true);
    setTimeout(() => setShareSuccess(false), 3000);
    toast.success('Product link copied to clipboard!');
  }

  function handleShare() {
    const shareUrl = getPublicShareUrl({ color: getColorName(selectedColor) });
    const shareText = `Explore "${productName}" by Younora Atelier — ${formatPaise(sellingPrice)}. Pure Handloom Luxury`;

    if (navigator.share) {
      navigator.share({ title: productName, text: shareText, url: shareUrl }).catch((err) => {
        if (err?.name === 'AbortError') return;
        copyShareLink(shareUrl);
      });
    } else {
      copyShareLink(shareUrl);
    }
  }

  const categoryName = product.category?.name || 'Coats & Silhouettes';

  return (
    <div className="bg-white min-h-screen pb-20 md:pb-12">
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

      {/* Main Two-Column Garment Section with Breadcrumbs above Gallery/Image */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6">
        {/* Breadcrumbs Navigation above Image */}
        <nav className="flex items-center space-x-1.5 sm:space-x-2 text-[10px] sm:text-xs text-slate-500 font-sans mb-3 sm:mb-6" aria-label="Breadcrumb">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-14">
          {/* Left Column: Interactive Product Gallery */}
          <div className="lg:col-span-6 space-y-2.5 sm:space-y-4">
            {/* Main Hero Garment Photo with Overlaid Prev/Next Arrows */}
            <div className="relative aspect-[3/4] w-full rounded-xl sm:rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#EDE8DF] shadow-xs sm:shadow-md group">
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
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#001244] shadow-md flex items-center justify-center transition-all focus:outline-none"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#001244] shadow-md flex items-center justify-center transition-all focus:outline-none"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </>
              )}

              {/* Discount Tag */}
              {discountPercent > 0 && (
                <span className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-[#C2273D] text-white rounded-full shadow-sm z-10">
                  {discountPercent}% OFF
                </span>
              )}

              {/* Top-Right Save (Wishlist) & Share Action Icons */}
              <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-center gap-1.5 sm:gap-2 z-10">
                {/* Save to Wishlist Button */}
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  className="w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white backdrop-blur-xs text-slate-700 hover:text-rose-600 shadow-md flex items-center justify-center transition-all focus:outline-none"
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  title={isWishlisted ? 'Saved in wishlist' : 'Save to wishlist'}
                >
                  <Heart
                    className={`w-3.5 h-3.5 sm:w-5 sm:h-5 transition-colors ${isWishlisted ? 'fill-rose-600 text-rose-600' : 'text-slate-700'
                      }`}
                  />
                </button>

                {/* Share Button */}
                <button
                  type="button"
                  onClick={handleShare}
                  className="w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white backdrop-blur-xs text-slate-700 hover:text-[#001244] shadow-md flex items-center justify-center transition-all focus:outline-none"
                  aria-label="Share product"
                  title={shareSuccess ? 'Link copied!' : 'Share product'}
                >
                  <Share2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>

            {/* Color-Specific Photography Thumbnails */}
            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2 sm:gap-3">
                {images.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-square rounded-lg sm:rounded-xl overflow-hidden bg-[#FAF7F2] border-2 transition-all ${selectedImageIdx === idx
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
          <div className="lg:col-span-6 space-y-3.5 sm:space-y-6">
            <div>
              {/* Category */}
              <span className="text-[10px] sm:text-xs uppercase tracking-widest font-semibold text-[#9A6700] block mb-0.5 sm:mb-1">
                {categoryName}
              </span>

              {/* Title */}
              <h2 className="  text-xl sm:text-3xl lg:text-4xl font-bold text-[#001244] leading-snug sm:leading-tight">
                {productName}
              </h2>

              {/* Dynamic Original Rating & Reviews (Only shown when original reviews exist) */}
              {reviewsList.length > 0 && (() => {
                const avg = (reviewsList.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviewsList.length).toFixed(1);
                return (
                  <div className="flex items-center gap-1.5 sm:gap-2 mt-1.5 sm:mt-2">
                    <div className="flex items-center text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${i < Math.round(Number(avg))
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200'
                            }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-slate-800">{avg}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('review');
                        const el = document.getElementById('product-tabs-section');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-[11px] sm:text-xs text-slate-500 hover:text-[#001244] font-medium transition-colors cursor-pointer"
                    >
                      [{reviewsList.length} {reviewsList.length === 1 ? 'Review' : 'Reviews'}]
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* Price (e.g. $75.00 $150.00 / ₹9,999 ₹14,999) */}
            <div className="flex items-baseline gap-2.5 sm:gap-3">
              <span className="  font-bold text-xl sm:text-2xl lg:text-3xl text-[#001244]">
                {formatPaise(sellingPrice)}
              </span>
              {mrp > sellingPrice && (
                <span className="text-xs sm:text-base text-slate-400 line-through">
                  {formatPaise(mrp)}
                </span>
              )}
            </div>

            {/* Short Editorial Description with Expandable See More / See Less */}
            {(() => {
              const desc =
                product.shortDescription ||
                product.description ||
                'Crafted with master artisanal handloom weaving and tailored silhouettes. Features breathable natural mulberry fibers and meticulous heirloom finishing.';
              const isLong = desc.length > 110;

              return (
                <div className="space-y-1">
                  <p
                    className={`text-[11px] sm:text-xs lg:text-sm text-slate-600 leading-relaxed font-light ${!isDescExpanded && isLong ? 'line-clamp-2' : ''
                      }`}
                  >
                    {desc}
                  </p>
                  {isLong && (
                    <button
                      type="button"
                      onClick={() => setIsDescExpanded(!isDescExpanded)}
                      className="text-[11px] sm:text-xs font-semibold text-[#9A6700] hover:text-[#7A5200] hover:underline transition-colors focus:outline-none flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isDescExpanded ? 'See less' : 'See more'}</span>
                    </button>
                  )}
                </div>
              );
            })()}

            <hr className="border-slate-100" />

            {/* Color Swatch Picker */}
            {colorsList.length > 0 && (
              <div className="space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#001244]">
                    Color :{' '}
                    <span className="font-semibold text-slate-600 normal-case">
                      {getColorName(selectedColor) || 'Standard'}
                    </span>
                  </span>
                  {images.length > 0 && (
                    <span className="text-[10px] text-slate-400 font-medium">
                      {images.length} {images.length === 1 ? 'photo' : 'photos'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                  {colorsList.map((c, i) => {
                    const cName = getColorName(c);
                    const cHex = getColorHex(c);
                    const isSelected = isSameColor(selectedColor, c) || (!selectedColor && i === 0);
                    const colorPhotoCount = Array.isArray(c?.images) ? c.images.length : 0;

                    return (
                      <button
                        key={cName || i}
                        type="button"
                        onClick={() => handleColorSelect(c)}
                        className={`group/color relative rounded-full p-0.5 transition-all flex items-center gap-1.5 ${isSelected
                          ? 'ring-2 ring-offset-2 ring-[#001244] scale-110'
                          : 'hover:scale-105 opacity-80 hover:opacity-100'
                          }`}
                        title={colorPhotoCount > 0 ? `${cName} (${colorPhotoCount} photos)` : cName}
                        aria-label={`Select color ${cName}`}
                      >
                        <span
                          className="w-6 h-6 sm:w-7 sm:h-7 rounded-full block border border-slate-300 shadow-2xs"
                          style={{ backgroundColor: cHex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector Pills (Dynamic from variants & custom sizes) */}
            <div className={`space-y-1.5 sm:space-y-2 p-2 -mx-2 rounded-lg transition-all ${sizeErrorHighlight ? 'bg-rose-50/80 ring-1 ring-rose-400' : ''}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#001244]">
                  Size : <span className={`font-semibold ${sizeErrorHighlight ? 'text-rose-600 font-bold animate-pulse' : 'text-slate-600'}`}>{selectedSize ? (selectedSize === 'FREE_SIZE' ? 'Free Size' : selectedSize) : (sizeErrorHighlight ? 'Please Select Size' : 'Select Size')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsSizeChartOpen(true)}
                  className="text-[11px] sm:text-xs text-[#9A6700] hover:underline font-semibold flex items-center gap-1"
                >
                  <Ruler className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>Size Guide</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 sm:gap-2.5">
                {availableSizes.map((sz) => {
                  const isSelected = selectedSize === sz;
                  const displaySize = sz === 'FREE_SIZE' ? 'Free Size' : sz;

                  // Find variant for this specific size and color
                  const variantForThis = colorVariants.find(
                    (v) => v.size === sz || String(v.size).toUpperCase() === String(sz).toUpperCase()
                  );

                  // Offered if variant exists in this color (or if product has 0 variants total)
                  const isOfferedInColor = variants.length === 0 || Boolean(variantForThis);
                  const sizeStock = variantForThis
                    ? (variantForThis.stockQuantity ?? variantForThis.stock ?? 0)
                    : (variants.length === 0 ? (product.stock ?? 15) : 0);

                  const isSizeSoldOut = isOfferedInColor && (variants.length > 0 ? sizeStock <= 0 : false);

                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!isOfferedInColor || isSizeSoldOut}
                      onClick={() => {
                        if (!isOfferedInColor || isSizeSoldOut) return;
                        setSelectedSize(sz);
                        setSizeErrorHighlight(false);
                      }}
                      className={`min-w-[36px] sm:min-w-[44px] h-8 sm:h-10 px-2.5 sm:px-3.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-bold transition-all border relative ${!isOfferedInColor || isSizeSoldOut
                        ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed line-through'
                        : isSelected
                          ? 'bg-[#C68B59] text-white border-[#C68B59] shadow-xs'
                          : sizeErrorHighlight
                            ? 'bg-white text-slate-700 border-rose-300 hover:border-rose-500'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      title={
                        !isOfferedInColor
                          ? `Not offered in ${getColorName(selectedColor) || 'selected color'}`
                          : isSizeSoldOut
                            ? `Out of stock in ${getColorName(selectedColor) || 'selected color'}`
                            : `Select Size ${displaySize}`
                      }
                    >
                      <span className={(!isOfferedInColor || isSizeSoldOut) ? 'line-through text-slate-300' : ''}>
                        {displaySize}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Stock Status Badge */}
              <div className="flex items-center pt-0.5 sm:pt-1">
                {isOutOfStock ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    Out of Stock {selectedColor ? `in ${getColorName(selectedColor)}` : ''}
                  </span>
                ) : currentStock <= 5 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    Only {currentStock} left in stock!
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> In Stock
                  </span>
                )}
              </div>
            </div>

            {/* Quantity Stepper & Add to Cart / Buy Now */}
            <div className="flex items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
              {/* Stepper (- qty +) synced with cart when already in bag */}
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden h-9 sm:h-12 bg-white shrink-0">
                <button
                  type="button"
                  disabled={!isInCart && quantity <= 1}
                  onClick={() => {
                    if (isInCart && activeCartItem) {
                      updateQty(activeCartItem.variantId || activeCartItem.sku, inCartQty - 1);
                      return;
                    }
                    setQuantity((prev) => Math.max(1, prev - 1));
                  }}
                  className="px-2.5 sm:px-3.5 h-full text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
                <span className="w-7 sm:w-10 text-center text-xs font-bold text-[#001244]">
                  {displayedQty}
                </span>
                <button
                  type="button"
                  disabled={currentStock > 0 && displayedQty >= currentStock}
                  onClick={() => {
                    if (currentStock > 0 && displayedQty >= currentStock) {
                      toast.info(`Only ${currentStock} ${currentStock === 1 ? 'unit is' : 'units are'} available in stock.`);
                      return;
                    }
                    if (isInCart && activeCartItem) {
                      updateQty(activeCartItem.variantId || activeCartItem.sku, inCartQty + 1);
                      return;
                    }
                    setQuantity((prev) => prev + 1);
                  }}
                  className="px-2.5 sm:px-3.5 h-full text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>

              {/* Add To Cart / Go to Bag Button with Confetti Pop */}
              <div className="relative flex-1 min-w-0">
                <Button
                  onClick={() => {
                    if (isInCart && addToBagState === 'idle') {
                      navigate('/cart');
                      return;
                    }
                    handleAddToBag();
                  }}
                  disabled={(!isInCart && isOutOfStock) || addToBagState === 'loading'}
                  className={`w-full h-9 sm:h-12 text-white text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-lg shadow-xs transition-all duration-300 px-2 sm:px-4 flex items-center justify-center gap-1.5 relative overflow-visible ${addToBagState === 'added'
                    ? 'bg-emerald-700 hover:bg-emerald-800 scale-102 shadow-emerald-500/20'
                    : isInCart && addToBagState === 'idle'
                      ? 'bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8]'
                      : addToBagState === 'loading'
                        ? 'bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] scale-95 opacity-90'
                        : 'bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] hover:brightness-105'
                    }`}
                >
                  <ConfettiPop active={addToBagState === 'added'} />

                  {addToBagState === 'loading' ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-white" />
                  ) : addToBagState === 'added' ? (
                    <>
                      <Check className="w-4 h-4 shrink-0 text-white" />
                      <span>Added!</span>
                    </>
                  ) : isInCart ? (
                    <>
                      <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span>Go to Bag</span>
                    </>
                  ) : isOutOfStock ? (
                    'Out of Stock'
                  ) : (
                    <>
                      <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span className="sm:hidden">Add to Bag</span>
                      <span className="hidden sm:inline">Add to Shopping Bag</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Buy Now Button */}
              <Button
                onClick={() => handleBuyNow()}
                disabled={isOutOfStock}
                className="flex-1 min-w-0 h-9 sm:h-12 bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] hover:brightness-105 text-white text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-lg shadow-xs transition-all px-2 sm:px-4"
              >
                Buy Now
              </Button>
            </div>

            {/* Product Meta: SKU, Tags */}
            <div className="pt-3 sm:pt-4 border-t border-slate-100 space-y-1 sm:space-y-2 text-[11px] sm:text-xs text-slate-600">
              <p>
                <span className="font-bold text-[#001244]">SKU :</span>{' '}
                <span className="font-mono text-slate-500">{activeVariant?.sku || 'GHFT9524SAAA'}</span>
              </p>
              <p>
                <span className="font-bold text-[#001244]">Tags :</span>{' '}
                <span className="text-slate-500">Women, Coat, Fashion, Handloom Silk, Luxury</span>
              </p>
            </div>

            {/* Indian Pincode Delivery Check */}
            <div className="p-3 sm:p-4 bg-[#FAF7F2] rounded-xl border border-[#EDE8DF]">
              <div className="flex items-center space-x-1.5 sm:space-x-2 mb-1.5 sm:mb-2">
                <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#9A6700]" />
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#001244]">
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
                  className="flex-1 px-2.5 py-1.5 sm:py-2 text-[11px] sm:text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#C68B59] bg-white"
                />
                <button
                  type="submit"
                  disabled={isCheckingPin}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold bg-[#001244] text-[#FFE7A8] rounded-lg hover:bg-[#001A5E] disabled:opacity-50 shrink-0"
                >
                  {isCheckingPin ? 'Checking...' : 'Check'}
                </button>
              </form>

              {pincodeStatus && (
                <p
                  className={`mt-1.5 sm:mt-2 text-[10px] sm:text-xs font-medium ${pincodeStatus.serviceable ? 'text-emerald-700' : 'text-[#C2273D]'
                    }`}
                >
                  {pincodeStatus.message}
                </p>
              )}
            </div>

            {/* Call Us to Return / Exchange Concierge Block (§6.7 / §7.5) */}
            <div className="p-2.5 sm:p-3.5 bg-[#FAF7F2] rounded-xl border border-[#EDE8DF] flex items-center justify-between gap-2 sm:gap-3 text-xs">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white border border-[#D4AF37]/40 flex items-center justify-center text-[#9A6700] shrink-0">
                  <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="min-w-0">
                  <span className="  font-bold text-[11px] sm:text-xs text-[#001244] block truncate">Easy Returns & Exchanges</span>
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block truncate">To return or exchange, call concierge</span>
                </div>
              </div>
              <a
                href={`tel:${returnPhone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 bg-[#001244] text-[#FFE7A8] hover:bg-[#001a5e] rounded-lg font-mono text-[10px] sm:text-xs font-semibold shrink-0 transition-colors"
              >
                <span>Call {returnPhone}</span>
              </a>
            </div>


          </div>
        </div>
      </section>

      {/* 3. Tabbed Bottom Section (Matching Reference Image 1) */}
      <section id="product-tabs-section" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-8 sm:mt-16 lg:mt-24">
        {/* Tab Headers: Description | Additional Information */}
        <div className="flex justify-center border-b border-slate-200">
          <div className="flex space-x-6 sm:space-x-12">
            {[
              { id: 'description', label: 'Description' },
              { id: 'additional', label: 'Additional Information' },
              { id: 'review', label: 'Review' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2.5 sm:pb-4 text-xs sm:text-base lg:text-lg   font-bold transition-all relative ${activeTab === tab.id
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
        <div className="pt-5 sm:pt-10">
          {activeTab === 'description' && (
            <div className="max-w-3xl mx-auto space-y-2.5 sm:space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <h3 className="  font-bold text-base sm:text-lg text-[#001244]">
                Product Overview & Highlights
              </h3>
              <p>
                {product.description || 'Quality-crafted footwear and everyday accessories from Rider Shoe and Fashion.'}
              </p>
              {Array.isArray(product.highlights) && product.highlights.length > 0 && (
                <ul className="list-disc pl-4 sm:pl-5 space-y-1 sm:space-y-1.5 pt-1 sm:pt-2">
                  {product.highlights.map((hl, idx) => (
                    <li key={idx}>{hl}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'additional' && (
            <div className="max-w-3xl mx-auto space-y-2.5 sm:space-y-4 text-xs sm:text-sm text-slate-600">
              <h3 className="  font-bold text-base sm:text-lg text-[#001244]">
                Product Specifications
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 border border-slate-200 rounded-xl p-3.5 sm:p-6 bg-[#FAF7F2]">
                <div>
                  <p className="font-bold text-[#001244]">Brand:</p>
                  <p className="text-slate-600">{product.brand || 'Rider Shoe and Fashion'}</p>
                </div>
                <div>
                  <p className="font-bold text-[#001244]">Country of Origin:</p>
                  <p className="text-slate-600">{product.countryOfOrigin || 'India'}</p>
                </div>
                {Array.isArray(product.specifications) &&
                  product.specifications.map((spec, idx) => (
                    <div key={idx}>
                      <p className="font-bold text-[#001244]">{spec.key}:</p>
                      <p className="text-slate-600">{spec.value}</p>
                    </div>
                  ))}
                {product.hsnCode ? (
                  <div>
                    <p className="font-bold text-[#001244]">HSN Code:</p>
                    <p className="text-slate-600">{product.hsnCode}</p>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {activeTab === 'review' && (() => {
            const totalReviews = reviewsList.length;
            const avgRating = totalReviews > 0
              ? (reviewsList.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / totalReviews).toFixed(1)
              : '0.0';

            const starBreakdown = [5, 4, 3, 2, 1].map((s) => {
              const count = reviewsList.filter((r) => Math.round(Number(r.rating) || 5) === s).length;
              const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
              return { stars: `${s} Star`, count, pct: `${pct}%`, rawPct: pct };
            });

            const sortedReviews = [...reviewsList].sort((a, b) => {
              if (reviewSort === 'oldest') {
                return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
              }
              if (reviewSort === 'rating_high') {
                return (Number(b.rating) || 0) - (Number(a.rating) || 0);
              }
              if (reviewSort === 'rating_low') {
                return (Number(a.rating) || 0) - (Number(b.rating) || 0);
              }
              // Default: newest
              return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });

            if (totalReviews === 0) {
              return (
                <div className="text-center py-12 sm:py-16 px-4 bg-[#FAF7F2] rounded-2xl border border-[#EDE8DF] space-y-3">
                  <div className="w-12 h-12 rounded-full bg-white border border-[#D4AF37]/30 flex items-center justify-center mx-auto text-[#9A6700] shadow-2xs">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h4 className="  font-bold text-base sm:text-lg text-[#001244]">
                    No Reviews Yet
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    There are currently no reviews for this garment. Be the first patron to share your thoughts!
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-8 sm:space-y-12">
                {/* Dynamic Review Aggregate Header (Original Customer Ratings) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center bg-[#FAF7F2] p-4 sm:p-8 rounded-xl sm:rounded-2xl border border-[#EDE8DF]">
                  {/* Dynamic Rating Score & Stars */}
                  <div className="md:col-span-4 text-center md:border-r md:border-slate-200 pr-0 md:pr-4 space-y-1">
                    <div className="flex items-baseline justify-center gap-1">
                      <span className="  font-extrabold text-3xl sm:text-5xl text-[#001244]">
                        {avgRating}
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-slate-500">out of 5</span>
                    </div>
                    <div className="flex justify-center text-amber-500 py-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 sm:w-5 sm:h-5 ${i < Math.round(Number(avgRating))
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200'
                            }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500">
                      ({totalReviews} {totalReviews === 1 ? 'Review' : 'Reviews'})
                    </p>
                  </div>

                  {/* Dynamic Star Distribution Progress Bars */}
                  <div className="md:col-span-8 space-y-1.5 sm:space-y-2 max-w-lg mx-auto md:mx-0 w-full">
                    {starBreakdown.map((row) => (
                      <div key={row.stars} className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs">
                        <span className="w-10 sm:w-12 text-slate-600 font-medium shrink-0">{row.stars}</span>
                        <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-[#C68B59] rounded-full transition-all duration-500"
                            style={{ width: row.pct }}
                          />
                        </div>
                        <span className="w-8 text-right text-[10px] text-slate-400 font-mono">
                          {row.pct}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Review List Header */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 sm:pb-4">
                    <div>
                      <h4 className="  font-bold text-base sm:text-lg text-[#001244]">Review List</h4>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        Showing 1-{reviewsList.length} of {reviewsMeta?.total || totalReviews} verified {(reviewsMeta?.total || totalReviews) === 1 ? 'review' : 'reviews'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-600">
                      <label htmlFor="review-sort-select" className="cursor-pointer select-none">
                        Sort by :
                      </label>
                      <div className="relative inline-flex items-center">
                        <select
                          id="review-sort-select"
                          value={reviewSort}
                          onChange={(e) => setReviewSort(e.target.value)}
                          aria-label="Sort reviews"
                          className="appearance-none bg-transparent pr-4 pl-0.5 py-0.5 font-bold text-[#001244] cursor-pointer focus:outline-none text-[11px] sm:text-xs border-b border-transparent hover:border-[#001244] transition-colors"
                        >
                          <option value="newest" className="font-medium text-slate-800">Newest</option>
                          <option value="oldest" className="font-medium text-slate-800">Oldest</option>
                          <option value="rating_high" className="font-medium text-slate-800">Highest Rating</option>
                          <option value="rating_low" className="font-medium text-slate-800">Lowest Rating</option>
                        </select>
                        <ChevronDown className="w-3 h-3 text-[#001244] pointer-events-none absolute right-0" />
                      </div>
                    </div>
                  </div>

                  {/* Original Dynamic Reviews */}
                  {sortedReviews.map((rev, idx) => (
                    <div key={rev._id || idx} className="border-b border-slate-100 pb-6 sm:pb-8 space-y-2.5 sm:space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center   font-bold text-xs sm:text-sm border border-[#D4AF37]/30 shadow-2xs shrink-0 select-none">
                            {(rev.reviewerName || 'Patron').trim().charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h5 className="text-[11px] sm:text-xs font-bold text-[#001244]">
                              {rev.reviewerName || 'Verified Patron'}
                            </h5>
                            {rev.isVerifiedPurchase && (
                              <span className="text-[9px] sm:text-[10px] text-emerald-600 font-medium">(Verified)</span>
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] sm:text-xs text-slate-400">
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
                          <h6 className="text-[11px] sm:text-xs font-bold text-[#001244]">{rev.title}</h6>
                        )}
                        <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed mt-1">
                          {rev.comment}
                        </p>
                      </div>

                      {/* Rating Stars */}
                      <div className="flex items-center gap-1 text-amber-500 text-xs">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${i < (rev.rating || 5)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-200'
                              }`}
                          />
                        ))}
                        <span className="text-slate-600 font-bold ml-1 text-[11px] sm:text-xs">
                          {Number(rev.rating || 5).toFixed(1)}
                        </span>
                      </div>

                      {/* Official Atelier Response */}
                      {rev.adminReply && (rev.adminReply.text || rev.adminReply.reply) && (
                        <div className="mt-3 ml-2 sm:ml-8 p-3 rounded-sm bg-[#FAF7F2] border border-[#E2E6EE] border-l-2 border-l-[#D4AF37] space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#001244] text-[#FFE7A8] flex items-center justify-center   font-bold text-[10px] sm:text-xs border border-[#D4AF37]/40 shadow-2xs shrink-0 select-none">
                                {(rev.adminReply.byName || rev.adminReply.by?.name || 'Younora Concierge').trim().charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="text-[11px] sm:text-xs font-bold text-[#001244] block">
                                  {rev.adminReply.byName || rev.adminReply.by?.name || 'Younora Concierge'}
                                </span>
                                <span className="text-[9px] sm:text-[10px] text-[#B27D31] font-semibold tracking-wide uppercase">
                                  Official Atelier Response
                                </span>
                              </div>
                            </div>
                            {rev.adminReply.at && (
                              <span className="text-[9px] sm:text-[10px] text-slate-400">
                                {new Date(rev.adminReply.at).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] sm:text-xs text-slate-700 leading-relaxed pl-8">
                            {rev.adminReply.text || rev.adminReply.reply}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 4. Similar Silhouette Curations Carousel */}
      {similarProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-10 sm:mt-20 pt-6 sm:pt-12 border-t border-slate-200">
          <div className="flex items-center justify-between mb-4 sm:mb-8">
            <div>
              <span className="text-[10px] sm:text-xs uppercase tracking-widest text-[#9A6700] font-semibold block">
                Complementary Silhouettes
              </span>
              <h3 className="  text-lg sm:text-2xl font-bold text-[#001244]">
                Patrons Also Admired
              </h3>
            </div>
            <Link to="/products" className="text-[11px] sm:text-xs font-semibold text-[#9A6700] hover:underline">
              View Complete Atelier &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-6">
            {similarProducts.slice(0, 4).map((p) => (
              <ProductCard key={p._id || p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Bottom Action Bar (Only shows when mobile responsive) */}
      <div className="ynr-pdp-bottom-bar md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EDE8DF] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] py-2 px-3">
        <div className="flex items-center justify-between gap-2 max-w-md mx-auto">
          {/* Garment Summary: Thumbnail + Title + Price */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <img
              src={primaryImage}
              alt={productName}
              className="w-9 h-9 rounded-md object-cover border border-[#EDE8DF] shrink-0"
            />
            <div className="min-w-0 flex flex-col justify-center">
              <span className="  font-bold text-[11px] text-[#001244] truncate block max-w-[110px] leading-tight">
                {productName}
              </span>
              <div className="flex items-baseline gap-1">
                <span className="  font-bold text-xs text-[#001244]">
                  {formatPaise(sellingPrice)}
                </span>
                {mrp > sellingPrice && (
                  <span className="text-[10px] text-slate-400 line-through">
                    {formatPaise(mrp)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons: ADD TO BAG & BUY NOW */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <Button
                onClick={() => {
                  if (isInCart && addToBagState === 'idle') {
                    navigate('/cart');
                    return;
                  }
                  handleAddToBag();
                }}
                disabled={(!isInCart && isOutOfStock) || addToBagState === 'loading'}
                className={`h-8.5 px-2.5 text-white text-[10px] font-bold uppercase tracking-wider rounded-md shadow-xs transition-all duration-300 flex items-center justify-center gap-1 relative overflow-visible ${addToBagState === 'added'
                  ? 'bg-emerald-700 hover:bg-emerald-800 scale-102'
                  : isInCart && addToBagState === 'idle'
                    ? 'bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8]'
                    : addToBagState === 'loading'
                      ? 'bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] scale-95 opacity-90'
                      : 'bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] hover:brightness-105'
                  }`}
              >
                <ConfettiPop active={addToBagState === 'added'} />

                {addToBagState === 'loading' ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0 text-white" />
                ) : addToBagState === 'added' ? (
                  <>
                    <Check className="w-3 h-3 shrink-0 text-white" />
                    <span>Added!</span>
                  </>
                ) : isInCart ? (
                  <>
                    <ShoppingBag className="w-3 h-3 shrink-0" />
                    <span>Go to Bag ({inCartQty})</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3 h-3 shrink-0" />
                    <span>{isOutOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
                  </>
                )}
              </Button>
            </div>
            <Button
              onClick={() => handleBuyNow()}
              disabled={isOutOfStock}
              className="h-8.5 px-2.5 bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] hover:brightness-105 text-white text-[10px] font-bold uppercase tracking-wider rounded-md shadow-xs transition-all"
            >
              Buy Now
            </Button>
          </div>
        </div>
      </div>

      {/* Size Selection Popup (Bottom Sheet on Mobile, Luxury Modal on Desktop) */}
      <SizeSelectionModal
        isOpen={isSizePopupOpen}
        onClose={() => setIsSizePopupOpen(false)}
        sizes={availableSizes}
        selectedSize={selectedSize}
        onSelectSize={(sz) => setSelectedSize(sz)}
        onConfirm={handleConfirmSizeFromModal}
        actionIntent={sizeActionIntent}
        productName={productName}
        primaryImage={primaryImage}
        sellingPrice={sellingPrice}
        mrp={mrp}
        selectedColor={selectedColor}
        onOpenSizeGuide={() => setIsSizeChartOpen(true)}
        sizeStockMap={sizeStockMap}
        isOutOfStock={isOutOfStock}
      />

      {/* Size Chart Modal */}
      <SizeChartModal isOpen={isSizeChartOpen} onClose={() => setIsSizeChartOpen(false)} />
    </div>
  );
}

export default ProductDetailPage;
