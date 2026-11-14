import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Tag,
  Check,
  X,
  Lock,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPaise, Button, Input, useToast } from '@younora/shared-ui';

const FREE_SHIPPING_THRESHOLD_PAISE = 500000; // ₹5,000 in integer paise

export function CartPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { cart, updateQty, removeFromCart, subtotalPaise, clearCart } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponDiscountPaise, setCouponDiscountPaise] = useState(0);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  // Free shipping progress calculations
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);
  const freeShippingProgress = Math.min(100, Math.round((subtotalPaise / FREE_SHIPPING_THRESHOLD_PAISE) * 100));

  // Delivery calculation (Rule 7 integer paise)
  const deliveryFeePaise = remainingForFreeShipping === 0 || subtotalPaise === 0 ? 0 : 15000; // ₹150 flat if below threshold

  // Grand Total calculation
  const grandTotalPaise = Math.max(0, subtotalPaise - couponDiscountPaise + deliveryFeePaise);

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setIsApplyingCoupon(true);
    // Simulate / calculate coupon discount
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
    }, 400);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscountPaise(0);
    setCouponInput('');
    toast.info('Coupon removed.');
  };

  if (!cart || cart.length === 0) {
    return (
      <div className="bg-[#FAF7F2] min-h-[70vh] py-16 flex items-center justify-center">
        <div className="max-w-md mx-auto text-center px-4">
          <div className="w-20 h-20 rounded-full bg-white border border-[#D4AF37]/50 flex items-center justify-center mx-auto mb-6 shadow-xs">
            <ShoppingBag className="w-10 h-10 text-[#9A6700]" />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
            Your Atelier Bag is Empty
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
            Your shopping bag awaits handcrafted royal silhouettes. Discover our master-woven Banarasi silks and heritage bridal creations.
          </p>
          <div className="mt-8">
            <Link to="/products">
              <Button className="bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] text-xs font-bold uppercase tracking-widest px-8 py-3.5 rounded-xs shadow-md">
                Explore Haute Couture
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb & Header */}
        <div className="border-b border-[#E2E6EE] pb-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <nav className="flex items-center space-x-2 text-xs text-slate-500 mb-2">
              <Link to="/" className="hover:text-[#9A6700]">Home</Link>
              <span>/</span>
              <span className="font-semibold text-[#001244]">Shopping Bag</span>
            </nav>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#001244]">
              Shopping Bag ({cart.length} {cart.length === 1 ? 'Garment' : 'Garments'})
            </h1>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-rose-700 hover:text-rose-900 transition-colors self-start sm:self-auto"
          >
            Clear Bag
          </button>
        </div>

        {/* Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Items & Progress (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Free Shipping Progress Ribbon */}
            <div className="bg-white p-4 rounded-sm border border-[#E2E6EE] shadow-xs">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-[#001244]">
                  {remainingForFreeShipping === 0 ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-600" />
                      Complimentary Insured Pan-India Express Shipping Unlocked!
                    </span>
                  ) : (
                    <>
                      Add <span className="font-bold text-[#9A6700]">{formatPaise(remainingForFreeShipping)}</span> more for Free Shipping
                    </>
                  )}
                </span>
                <span className="font-mono text-xs font-bold text-slate-500">{freeShippingProgress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#D4AF37] to-[#9A6700] transition-all duration-500"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="bg-white rounded-sm border border-[#E2E6EE] divide-y divide-[#E2E6EE] shadow-xs">
              {cart.map((item) => {
                const itemLineTotal = item.lineTotalPaise || item.pricePaise * item.qty;
                return (
                  <div key={item.sku} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6">
                    {/* Thumbnail Image */}
                    <div className="w-24 sm:w-28 aspect-3/4 bg-[#FAF7F2] rounded-xs overflow-hidden shrink-0 border border-slate-200">
                      <img
                        src={item.image || '/placeholder-garment.jpg'}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={item.slug ? `/products/${item.slug}` : '/products'}
                            className="font-serif font-bold text-sm sm:text-base text-[#001244] hover:text-[#9A6700] transition-colors leading-snug"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.sku)}
                            className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Specs: Color & Size */}
                        <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600 font-mono">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800">
                            Size: <span className="font-bold">{item.size || 'M'}</span>
                          </span>
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800">
                            Shade: <span className="font-bold">{item.color || 'Artisan'}</span>
                          </span>
                          <span className="text-[11px] text-slate-400">SKU: {item.sku}</span>
                        </div>
                      </div>

                      {/* Stepper & Price Row */}
                      <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                        {/* Stepper */}
                        <div className="flex items-center border border-slate-300 rounded-xs bg-[#FAF7F2]">
                          <button
                            type="button"
                            disabled={item.qty <= 1}
                            onClick={() => updateQty(item.sku, item.qty - 1)}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-[#001244] disabled:opacity-30 disabled:cursor-not-allowed"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold font-mono text-[#001244]">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.sku, item.qty + 1)}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-[#001244]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Price */}
                        <div className="text-right">
                          <span className="font-serif font-bold text-base sm:text-lg text-[#001244] block">
                            {formatPaise(itemLineTotal)}
                          </span>
                          {item.qty > 1 && (
                            <span className="text-[11px] text-slate-400 font-mono block">
                              {formatPaise(item.pricePaise)} each
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Atelier Luxury Packaging Guarantee Card */}
            <div className="bg-[#FAF3E0] border border-[#D4AF37]/50 rounded-sm p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
              <Sparkles className="w-5 h-5 text-[#9A6700] shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <span className="font-serif font-bold text-[#001244] text-sm block mb-1">
                  Complimentary Signature Atelier Presentation
                </span>
                Every Younora garment is individually steam-finished, cocooned in a protective breathable muslin preservation dust bag, and presented in a rigid gold-embossed trousseau keepsake box with handcrafted wooden hanger.
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary Card (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-sm border border-[#E2E6EE] p-5 sm:p-6 shadow-xs space-y-5">
              <h2 className="font-serif font-bold text-lg text-[#001244] border-b border-[#E2E6EE] pb-3">
                Order Summary
              </h2>

              {/* Coupon Code Form */}
              <div>
                <label htmlFor="coupon-code-input" className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-2">
                  Have a Promo Code?
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-300 rounded-xs">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-emerald-600" />
                      <span className="font-mono text-xs font-bold text-emerald-800">
                        {appliedCoupon.code}
                      </span>
                      <span className="text-[11px] text-emerald-600">(-{formatPaise(couponDiscountPaise)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <Input
                      id="coupon-code-input"
                      placeholder="e.g. YOUNORA10"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      className="text-xs font-mono uppercase h-10"
                    />
                    <Button
                      type="submit"
                      disabled={isApplyingCoupon || !couponInput.trim()}
                      className="bg-[#001244] text-[#FFE7A8] hover:bg-[#001A5E] text-xs font-bold px-4 h-10 rounded-xs shrink-0"
                    >
                      {isApplyingCoupon ? '...' : 'Apply'}
                    </Button>
                  </form>
                )}
              </div>

              {/* Price Details Breakdown */}
              <div className="space-y-3 pt-3 border-t border-[#E2E6EE] text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Product Price (Items Total)</span>
                  <span className="font-mono font-medium text-[#001244]">{formatPaise(subtotalPaise)}</span>
                </div>

                {couponDiscountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Coupon Savings</span>
                    <span className="font-mono">-{formatPaise(couponDiscountPaise)}</span>
                  </div>
                )}

                <div className="flex justify-between text-slate-600">
                  <span>Insured Express Shipping</span>
                  <span className="font-mono font-medium">
                    {deliveryFeePaise === 0 ? (
                      <span className="text-emerald-700 font-bold uppercase tracking-wider text-[11px]">
                        FREE
                      </span>
                    ) : (
                      formatPaise(deliveryFeePaise)
                    )}
                  </span>
                </div>

                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Estimated GST (Inclusive)</span>
                  <span className="font-mono">Included</span>
                </div>

                <div className="pt-3 border-t border-[#E2E6EE] flex justify-between items-baseline">
                  <span className="font-serif font-bold text-base text-[#001244]">Total Amount</span>
                  <span className="font-serif font-bold text-xl text-[#001244]">
                    {formatPaise(grandTotalPaise)}
                  </span>
                </div>
              </div>

              {/* Checkout CTA */}
              <Button
                onClick={() => navigate('/checkout')}
                className="w-full py-4 bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] rounded-xs text-xs font-bold uppercase tracking-widest shadow-md flex items-center justify-center gap-2 group transition-all"
              >
                <span>Proceed to Secure Checkout</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Button>

              {/* Trust Indicators */}
              <div className="pt-3 border-t border-[#E2E6EE] space-y-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#9A6700]" />
                  <span>256-bit SSL encrypted secure checkout via Razorpay</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#9A6700]" />
                  <span>7-Day Hassle-Free Returns with intact security tags</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CartPage;

