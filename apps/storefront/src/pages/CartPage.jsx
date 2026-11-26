import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  Check,
  Package,
  CreditCard,
  Headphones,
  Tag,
  Trash2,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { formatPaise, Button, useToast } from '@younora/shared-ui';
import { Seo } from '../components/common/Seo';

const FREE_SHIPPING_THRESHOLD_PAISE = 500000; // ₹5,000 in integer paise

export function CartPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const {
    cart,
    updateQty,
    removeFromCart,
    subtotalPaise,
    clearCart,
    totalCount,
    couponCode: appliedCouponCode,
    couponDiscountPaise,
    cartPricing,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  // Free shipping progress calculations
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);

  // Server-backed pricing breakdown (falls back cleanly if cartPricing is unavailable)
  const pricing = cartPricing || {};
  const effectiveCouponDiscountPaise =
    pricing.couponDiscount ?? pricing.discount ?? couponDiscountPaise ?? 0;
  const deliveryFeePaise =
    pricing.shippingFee !== undefined
      ? pricing.shippingFee
      : remainingForFreeShipping === 0 || subtotalPaise === 0
      ? 0
      : 15000;
  const gstAmountPaise = pricing.gstTotal?.total ?? 0;
  const isTaxInclusive = pricing.pricesInclusiveOfTax !== false;
  const gstRatesList = Array.isArray(pricing.items)
    ? [...new Set(pricing.items.map((it) => Number(it.gstPercent ?? 0)).filter((r) => !Number.isNaN(r)))]
    : [];
  const gstRateLabel = gstRatesList.length > 0 ? gstRatesList.map((r) => `${r}%`).join(', ') : '0%';
  const grandTotalPaise =
    pricing.grandTotal !== undefined && subtotalPaise > 0
      ? pricing.grandTotal
      : Math.max(
          0,
          subtotalPaise -
            effectiveCouponDiscountPaise +
            deliveryFeePaise +
            (isTaxInclusive ? 0 : gstAmountPaise)
        );

  // Total quantity of items in cart
  const totalItemsCount = cart.reduce((acc, item) => acc + (item.qty || 1), 0) || totalCount || 0;

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setIsApplyingCoupon(true);
    try {
      const result = await applyCoupon(code);
      setCouponInput('');
      toast.success(`Coupon "${result.code}" applied! You saved ${formatPaise(result.discountPaise)}`);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        `Coupon "${code}" is invalid or expired.`;
      toast.error(msg);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = async () => {
    await removeCoupon();
    setCouponInput('');
    toast.info('Coupon removed.');
  };

  if (!cart || cart.length === 0) {
    return (
      <div className="bg-white min-h-[75vh] py-16">
        <Seo title="Shopping Bag | Younora Haute Couture" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-md mx-auto text-center py-12">
            <div className="w-20 h-20 rounded-full bg-[#FAF7F2] border border-[#F0E4D8] flex items-center justify-center mx-auto mb-6 shadow-xs">
              <ShoppingBag className="w-9 h-9 text-[#8C6D58]" />
            </div>
            <h1 className="  text-2xl sm:text-3xl font-bold text-slate-900">
              Your Atelier Bag is Empty
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
              Your shopping bag awaits handcrafted royal silhouettes. Discover our master-woven Banarasi silks and modern luxury edits.
            </p>
            {!isAuthenticated && (
              <div className="mt-4 p-3 bg-[#FAF7F2] border border-[#D4AF37]/30 rounded-lg text-xs text-slate-700 flex items-center justify-center gap-2">
                <span>Already have items saved in your account?</span>
                <Link to="/login?redirect=/cart" className="font-bold underline text-[#001244]">
                  Sign In
                </Link>
              </div>
            )}
            <div className="mt-8">
              <Link to="/products">
                <Button className="bg-[#2C1810] hover:bg-[#1E110B] text-white text-xs font-bold uppercase tracking-wider px-8 py-3.5 rounded-md shadow-sm">
                  Explore Haute Couture
                </Button>
              </Link>
            </div>
          </div>

          {/* Trust Pillars */}
          <section className="mt-8 sm:mt-16 pt-6 sm:pt-10 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-8">
              <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
                <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <Package className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">Free Shipping</h4>
                  <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">Free shipping for order above ₹5,000</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
                <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <CreditCard className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">Flexible Payment</h4>
                  <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">Multiple secure payment options</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
                <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <Headphones className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">24x7 Support</h4>
                  <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">We support online all days.</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen py-4 sm:py-10">
      <Seo title={`Shopping Bag (${totalItemsCount} items) | Younora`} />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        {/* Free Shipping Alert Banner */}
        <div className="bg-[#FDF7F2] border border-[#F0E4D8] rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 text-[11px] sm:text-xs flex items-center justify-between text-slate-700 gap-2">
          <span className="font-medium truncate">
            {remainingForFreeShipping === 0 ? (
              <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                <span className="truncate">Complimentary Insured Pan-India Express Shipping Unlocked!</span>
              </span>
            ) : (
              <>
                Add <span className="font-bold text-[#B33924]">{formatPaise(remainingForFreeShipping)}</span> more for Free Shipping
              </>
            )}
          </span>
          <span className="text-slate-400 font-mono text-[10px] sm:text-[11px] shrink-0">Threshold: ₹5,000</span>
        </div>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-start">
          {/* Left Column: Cart Table & Controls (8 cols) */}
          <div className="lg:col-span-8 space-y-4 sm:space-y-5">
            <div className="bg-white rounded-lg overflow-hidden border border-slate-100 sm:border-transparent">
              {/* Warm Caramel Table Header Bar */}
              <div className="bg-[#EAA855] text-[#2C1810] font-sans font-bold text-[10px] sm:text-xs md:text-sm py-2 sm:py-3.5 px-2 sm:px-4 rounded-md flex items-center justify-between shadow-xs select-none">
                <div className="w-[36%] sm:w-[42%]">Product</div>
                <div className="w-[15%] sm:w-[15%] text-left">Price</div>
                <div className="w-[22%] sm:w-[18%] text-center">
                  <span className="sm:hidden">Qty</span>
                  <span className="hidden sm:inline">Quantity</span>
                </div>
                <div className="w-[17%] sm:w-[15%] text-right">
                  <span className="sm:hidden">Total</span>
                  <span className="hidden sm:inline">Subtotal</span>
                </div>
                <div className="w-[10%] text-center">Action</div>
              </div>

              {/* Table Rows */}
              <div className="divide-y divide-slate-100">
                {cart.map((item) => {
                  const itemLineTotal = item.lineTotalPaise || item.pricePaise * item.qty;
                  const itemColor = typeof item.color === 'object' ? item.color?.name : item.color || 'Standard';
                  const itemSize = item.size || 'M';

                  return (
                    <div
                      key={item.variantId || `${item.sku}-${itemColor}-${itemSize}`}
                      className="py-3 sm:py-5 px-1.5 sm:px-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors"
                    >
                      {/* Product Column: Thumbnail + Title & Meta */}
                      <div className="w-[36%] sm:w-[42%] flex items-center gap-1.5 sm:gap-3.5 min-w-0 pr-1 sm:pr-2">
                        {/* Thumbnail Image */}
                        <div className="w-11 h-11 sm:w-18 sm:h-18 rounded-md overflow-hidden bg-[#FAF7F2] shrink-0 border border-slate-100">
                          <img
                            src={item.image || '/placeholder-garment.jpg'}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.src = 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=300&q=80';
                            }}
                          />
                        </div>

                        {/* Title and Details (Color | Size) */}
                        <div className="min-w-0 flex-1">
                          <Link
                            to={item.slug ? `/products/${item.slug}` : '/products'}
                            className="font-sans font-semibold text-[11px] sm:text-sm text-slate-900 hover:text-[#B33924] transition-colors line-clamp-1 block leading-tight"
                          >
                            {item.name}
                          </Link>
                          <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 font-normal truncate">
                            <span className="hidden sm:inline">Color : </span><span className="text-slate-700">{itemColor}</span>
                            <span className="mx-1 text-slate-300">|</span>
                            <span className="hidden sm:inline">Size : </span><span className="text-slate-700">{itemSize}</span>
                          </p>
                          {typeof item.availableStock === 'number' && item.availableStock < 999 && (
                            item.availableStock <= 0 ? (
                              <span className="text-[10px] text-rose-600 font-semibold block mt-0.5">
                                Out of stock — please remove
                              </span>
                            ) : item.qty > item.availableStock ? (
                              <span className="text-[10px] text-amber-600 font-semibold block mt-0.5">
                                Only {item.availableStock} in stock (please reduce qty)
                              </span>
                            ) : null
                          )}
                        </div>
                      </div>

                      {/* Price Column */}
                      <div className="w-[15%] sm:w-[15%] text-left font-sans text-[10px] sm:text-xs md:text-sm font-medium text-slate-800 whitespace-nowrap">
                        {formatPaise(item.pricePaise)}
                      </div>

                      {/* Quantity Stepper Column */}
                      <div className="w-[22%] sm:w-[18%] flex justify-center">
                        <div className="flex items-center border border-slate-200 rounded-md bg-white shadow-2xs">
                          <button
                            type="button"
                            disabled={item.qty <= 1}
                            onClick={() => updateQty(item.variantId || item.sku, item.qty - 1)}
                            className="w-5 h-5 sm:w-7 sm:h-7 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                          </button>
                          <span className="w-5 sm:w-7 text-center text-[10px] sm:text-xs font-semibold text-slate-900 select-none">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            disabled={typeof item.availableStock === 'number' && item.availableStock > 0 && item.qty >= item.availableStock}
                            onClick={() => {
                              if (typeof item.availableStock === 'number' && item.qty >= item.availableStock) {
                                toast.info(`Only ${item.availableStock} ${item.availableStock === 1 ? 'unit is' : 'units are'} available in stock.`);
                                return;
                              }
                              updateQty(item.variantId || item.sku, item.qty + 1);
                            }}
                            className="w-5 h-5 sm:w-7 sm:h-7 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>

                      {/* Subtotal Column */}
                      <div className="w-[17%] sm:w-[15%] text-right font-sans text-[10px] sm:text-xs md:text-sm font-semibold text-slate-900 whitespace-nowrap pr-0.5">
                        {formatPaise(itemLineTotal)}
                      </div>

                      {/* Action Column: Delete Button on the Right Side */}
                      <div className="w-[10%] flex justify-center">
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId || item.sku)}
                          className="p-1 sm:p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors focus:outline-none"
                          aria-label={`Delete ${item.name} from cart`}
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[1.8]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Below Table Actions: Coupon Form & Clear Cart */}
            <div className="pt-2 sm:pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4">
              {/* Coupon Form */}
              <div className="w-full sm:w-auto">
                {appliedCouponCode ? (
                  <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 p-1.5 sm:p-2 bg-emerald-50 border border-emerald-200 rounded-md">
                    <span className="text-[10px] sm:text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                      <Tag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0" />
                      <span>Coupon <span className="font-bold">{appliedCouponCode}</span> applied (-{formatPaise(couponDiscountPaise)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-[10px] sm:text-xs text-rose-600 hover:text-rose-800 font-semibold underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                    <input
                      type="text"
                      placeholder="Coupon Code (e.g. YOUNORA10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      className="h-8 sm:h-10 px-2.5 sm:px-3 text-[11px] sm:text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-slate-400 placeholder:text-slate-400 placeholder:text-[10px] sm:placeholder:text-xs flex-1 sm:w-64 min-w-0"
                    />
                    <button
                      type="submit"
                      disabled={isApplyingCoupon || !couponInput.trim()}
                      className="h-8 sm:h-10 px-3 sm:px-6 bg-[#2C1810] hover:bg-[#1E110B] text-white text-[11px] sm:text-sm font-semibold rounded-md transition-colors shrink-0 disabled:opacity-60 whitespace-nowrap"
                    >
                      {isApplyingCoupon ? '...' : 'Apply Coupon'}
                    </button>
                  </form>
                )}
              </div>

              {/* Clear Shopping Cart Link */}
              <button
                type="button"
                onClick={clearCart}
                className="text-[10px] sm:text-xs font-semibold text-slate-500 hover:text-[#B33924] underline underline-offset-4 self-center sm:self-auto transition-colors"
              >
                Clear Shopping Cart
              </button>
            </div>
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-lg sm:rounded-xl border border-slate-200/80 p-3 sm:p-6 shadow-xs space-y-2.5 sm:space-y-4">
              <h2 className="font-sans font-bold text-xs sm:text-base md:text-lg text-slate-900 pb-1.5 sm:pb-3 border-b border-slate-100">
                Order Summary
              </h2>

              <div className="space-y-1.5 sm:space-y-3 text-[11px] sm:text-sm">
                <div className="flex justify-between text-slate-500">
                  <span>Items</span>
                  <span className="font-medium text-slate-900">{cart.length}</span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Sub Total</span>
                  <span className="font-medium text-slate-900">{formatPaise(subtotalPaise)}</span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Shipping</span>
                  <span className="font-medium text-slate-900">
                    {deliveryFeePaise === 0 ? (
                      <span className="text-emerald-700 font-bold uppercase text-[10px] sm:text-xs">FREE</span>
                    ) : (
                      formatPaise(deliveryFeePaise)
                    )}
                  </span>
                </div>

                {(gstAmountPaise > 0 || cartPricing) && (
                  <div className="flex justify-between text-slate-500">
                    <span>
                      GST ({gstRateLabel})
                      {gstAmountPaise > 0 && isTaxInclusive && (
                        <span className="text-[10px] text-slate-400 ml-1">(Incl. in price)</span>
                      )}
                    </span>
                    <span className="font-medium text-slate-900">
                      {gstAmountPaise > 0 && !isTaxInclusive
                        ? `+${formatPaise(gstAmountPaise)}`
                        : formatPaise(gstAmountPaise)}
                    </span>
                  </div>
                )}

                {effectiveCouponDiscountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount{appliedCouponCode ? ` (${appliedCouponCode})` : ''}</span>
                    <span>-{formatPaise(effectiveCouponDiscountPaise)}</span>
                  </div>
                )}

                <div className="pt-2 sm:pt-3 border-t border-slate-100 flex justify-between items-baseline">
                  <span className="font-sans font-medium text-[11px] sm:text-base text-slate-900">Total</span>
                  <span className="font-sans font-bold text-sm sm:text-xl text-slate-900">
                    {formatPaise(grandTotalPaise)}
                  </span>
                </div>
              </div>

              {/* Proceed to Checkout Button */}
              <button
                type="button"
                onClick={() => {
                  // Validate available stock before proceeding to checkout
                  const stockViolation = cart.find(
                    (i) => typeof i.availableStock === 'number' && i.availableStock < 999 && (i.availableStock <= 0 || i.qty > i.availableStock)
                  );
                  if (stockViolation) {
                    if (stockViolation.availableStock <= 0) {
                      toast.error(`'${stockViolation.name || 'An item'}' is currently out of stock. Please remove it to checkout.`);
                    } else {
                      toast.error(`'${stockViolation.name || 'An item'}' only has ${stockViolation.availableStock} available in stock. Please reduce quantity.`);
                    }
                    return;
                  }

                  if (!isAuthenticated) {
                    toast.info('Please sign in or create an account to proceed to checkout.');
                    navigate('/login?redirect=/checkout');
                  } else {
                    navigate('/checkout');
                  }
                }}
                aria-label="Proceed to Secure Checkout"
                className="w-full mt-2.5 sm:mt-4 py-2.5 sm:py-3.5 bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] border border-[#D4AF37]/40 rounded-md text-[11px] sm:text-sm font-semibold tracking-wide shadow-sm transition-all text-center block focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>

        {/* Bottom 3 Trust Pillars */}
        <section className="mt-5 sm:mt-12 pt-4 sm:pt-8 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-6 md:gap-8">
            {/* 1. Free Shipping */}
            <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
              <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <Package className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">Free Shipping</h4>
                <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">Free shipping for order above ₹5,000</p>
              </div>
            </div>

            {/* 2. Flexible Payment */}
            <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
              <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <CreditCard className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">Flexible Payment</h4>
                <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">Multiple secure payment options</p>
              </div>
            </div>

            {/* 3. 24x7 Support */}
            <div className="flex items-center gap-2.5 sm:gap-4 p-1.5 sm:p-0">
              <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-lg sm:rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <Headphones className="w-4 h-4 sm:w-7 sm:h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-[11px] sm:text-sm font-bold text-slate-900 leading-tight">24x7 Support</h4>
                <p className="text-[9px] sm:text-xs text-slate-500 mt-0.5 leading-tight">We support online all days.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default CartPage;
