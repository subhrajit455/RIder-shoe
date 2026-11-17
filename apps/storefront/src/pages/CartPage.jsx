import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  Check,
  X,
  Package,
  CreditCard,
  Headphones,
  Tag,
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
  const { cart, updateQty, removeFromCart, subtotalPaise, clearCart, totalCount } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponDiscountPaise, setCouponDiscountPaise] = useState(0);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  // Free shipping progress calculations
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);

  // Delivery calculation (Rule 7 integer paise)
  const deliveryFeePaise = remainingForFreeShipping === 0 || subtotalPaise === 0 ? 0 : 15000; // ₹150 flat if below threshold

  // Grand Total calculation
  const grandTotalPaise = Math.max(0, subtotalPaise - couponDiscountPaise + deliveryFeePaise);

  // Total quantity of items in cart
  const totalItemsCount = cart.reduce((acc, item) => acc + (item.qty || 1), 0) || totalCount || 0;

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setIsApplyingCoupon(true);
    setTimeout(() => {
      setIsApplyingCoupon(false);
      if (code === 'YOUNORA10' || code === 'FESTIVE10') {
        const discount = Math.round(subtotalPaise * 0.1);
        setAppliedCoupon({ code, percent: 10 });
        setCouponDiscountPaise(discount);
        toast.success(`Coupon "${code}" applied! You saved ${formatPaise(discount)}`);
      } else if (code === 'ROYAL500') {
        const discount = 50000; // ₹500
        setAppliedCoupon({ code, flat: 500 });
        setCouponDiscountPaise(discount);
        toast.success(`Coupon "${code}" applied! You saved ${formatPaise(discount)}`);
      } else {
        toast.error(`Coupon "${code}" is invalid or expired.`);
      }
    }, 350);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscountPaise(0);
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
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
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
          <section className="mt-16 pt-10 border-t border-slate-100">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <Package className="w-7 h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Free Shipping</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Free shipping for order above ₹5,000</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <CreditCard className="w-7 h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Flexible Payment</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Multiple secure payment options</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                  <Headphones className="w-7 h-7 stroke-[1.75]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">24x7 Support</h4>
                  <p className="text-xs text-slate-500 mt-0.5">We support online all days.</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <Seo title={`Shopping Bag (${totalItemsCount} items) | Younora`} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Free Shipping Alert Banner */}
        <div className="bg-[#FDF7F2] border border-[#F0E4D8] rounded-xl px-4 py-3 text-xs flex items-center justify-between text-slate-700">
          <span className="font-medium">
            {remainingForFreeShipping === 0 ? (
              <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                Complimentary Insured Pan-India Express Shipping Unlocked!
              </span>
            ) : (
              <>
                Add <span className="font-bold text-[#B33924]">{formatPaise(remainingForFreeShipping)}</span> more for Free Shipping
              </>
            )}
          </span>
          <span className="text-slate-400 font-mono text-[11px]">Threshold: ₹5,000</span>
        </div>

        {/* Two-Column Layout (Matching Reference Image) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Cart Table & Controls (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-lg overflow-hidden">
              {/* Warm Caramel Table Header Bar (Exact match to Reference Image) */}
              <div className="bg-[#EAA855] text-[#2C1810] font-sans font-semibold text-xs sm:text-sm py-3.5 px-4 sm:px-6 rounded-md flex items-center justify-between shadow-xs">
                <div className="w-[45%] sm:w-[48%] pl-8 sm:pl-9">Product</div>
                <div className="w-[18%] sm:w-[17%] text-left">Price</div>
                <div className="w-[20%] text-center">Quantity</div>
                <div className="w-[17%] sm:w-[15%] text-right">Subtotal</div>
              </div>

              {/* Table Rows (Matching Reference Image) */}
              <div className="divide-y divide-slate-100">
                {cart.map((item) => {
                  const itemLineTotal = item.lineTotalPaise || item.pricePaise * item.qty;
                  const itemColor = typeof item.color === 'object' ? item.color?.name : item.color || 'Standard';
                  const itemSize = item.size || 'M';

                  return (
                    <div
                      key={item.sku}
                      className="py-5 sm:py-6 px-2 sm:px-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors"
                    >
                      {/* Product Column: Remove [x] + Thumbnail + Title & Meta */}
                      <div className="w-[45%] sm:w-[48%] flex items-center gap-2 sm:gap-3.5 min-w-0 pr-2">
                        {/* Remove 'x' Button */}
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.sku)}
                          className="text-slate-400 hover:text-slate-700 p-1 transition-colors shrink-0 focus:outline-none"
                          aria-label={`Remove ${item.name}`}
                          title="Remove item"
                        >
                          <X className="w-4 h-4 stroke-[2.2]" />
                        </button>

                        {/* Thumbnail Image */}
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-md overflow-hidden bg-[#FAF7F2] shrink-0 border border-slate-100">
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
                            className="font-sans font-bold text-xs sm:text-sm text-slate-900 hover:text-[#B33924] transition-colors line-clamp-1 block leading-snug"
                          >
                            {item.name}
                          </Link>
                          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-normal truncate">
                            Color : <span className="text-slate-700">{itemColor}</span> | Size : <span className="text-slate-700">{itemSize}</span>
                          </p>
                        </div>
                      </div>

                      {/* Price Column */}
                      <div className="w-[18%] sm:w-[17%] text-left font-sans text-xs sm:text-sm font-medium text-slate-800">
                        {formatPaise(item.pricePaise)}
                      </div>

                      {/* Quantity Stepper Column (Exact match to Reference Image) */}
                      <div className="w-[20%] flex justify-center">
                        <div className="flex items-center border border-slate-200 rounded-md bg-white shadow-2xs">
                          <button
                            type="button"
                            disabled={item.qty <= 1}
                            onClick={() => updateQty(item.sku, item.qty - 1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                          <span className="w-7 sm:w-9 text-center text-xs font-semibold text-slate-900 select-none">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.sku, item.qty + 1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>

                      {/* Subtotal Column */}
                      <div className="w-[17%] sm:w-[15%] text-right font-sans text-xs sm:text-sm font-semibold text-slate-900">
                        {formatPaise(itemLineTotal)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Below Table Actions: Coupon Form & Clear Cart (Matching Reference Image) */}
            <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              {/* Coupon Form */}
              <div>
                {appliedCoupon ? (
                  <div className="flex items-center gap-3 p-2 bg-emerald-50 border border-emerald-200 rounded-md">
                    <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      Coupon <span className="font-bold">{appliedCoupon.code}</span> applied (-{formatPaise(couponDiscountPaise)})
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Coupon Code (e.g. YOUNORA10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      className="h-10 px-4 text-xs sm:text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:border-slate-400 placeholder:text-slate-400 w-48 sm:w-64"
                    />
                    <button
                      type="submit"
                      disabled={isApplyingCoupon || !couponInput.trim()}
                      className="h-10 px-6 bg-[#2C1810] hover:bg-[#1E110B] text-white text-xs sm:text-sm font-semibold rounded-md transition-colors shrink-0 disabled:opacity-60"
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
                className="text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#B33924] underline underline-offset-4 self-end sm:self-auto transition-colors"
              >
                Clear Shopping Cart
              </button>
            </div>
          </div>

          {/* Right Column: Order Summary Card (4 cols, Matching Reference Image) */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-5">
              <h2 className="font-sans font-bold text-base sm:text-lg text-slate-900 pb-3 border-b border-slate-100">
                Order Summary
              </h2>

              <div className="space-y-3.5 text-xs sm:text-sm">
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
                    {deliveryFeePaise === 0 ? '₹00.00' : formatPaise(deliveryFeePaise)}
                  </span>
                </div>

                <div className="flex justify-between text-slate-500">
                  <span>Taxes</span>
                  <span className="font-medium text-slate-900">₹00.00</span>
                </div>

                {couponDiscountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Coupon Discount</span>
                    <span>-{formatPaise(couponDiscountPaise)}</span>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 flex justify-between items-baseline">
                  <span className="font-sans font-medium text-sm sm:text-base text-slate-900">Total</span>
                  <span className="font-sans font-bold text-lg sm:text-xl text-slate-900">
                    {formatPaise(grandTotalPaise)}
                  </span>
                </div>
              </div>

              {/* Proceed to Checkout Button */}
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    toast.info('Please sign in or create an account to proceed to checkout.');
                    navigate('/login?redirect=/checkout');
                  } else {
                    navigate('/checkout');
                  }
                }}
                aria-label="Proceed to Secure Checkout"
                className="w-full mt-4 py-3.5 bg-[#2C1810] hover:bg-[#1E110B] text-white rounded-md text-xs sm:text-sm font-semibold tracking-wide shadow-xs transition-all text-center block focus:outline-none"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>

        {/* Bottom 3 Trust Pillars (Exact Match to Reference Image) */}
        <section className="mt-16 sm:mt-20 pt-10 border-t border-slate-100">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* 1. Free Shipping */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <Package className="w-7 h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Free Shipping</h4>
                <p className="text-xs text-slate-500 mt-0.5">Free shipping for order above ₹5,000</p>
              </div>
            </div>

            {/* 2. Flexible Payment */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <CreditCard className="w-7 h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Flexible Payment</h4>
                <p className="text-xs text-slate-500 mt-0.5">Multiple secure payment options</p>
              </div>
            </div>

            {/* 3. 24x7 Support */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#FDF6ED] border border-[#F5E5D3] flex items-center justify-center shrink-0 text-[#C68B59]">
                <Headphones className="w-7 h-7 stroke-[1.75]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">24x7 Support</h4>
                <p className="text-xs text-slate-500 mt-0.5">We support online all days.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default CartPage;
