import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { formatPaise, Button, useToast } from '@younora/shared-ui';

export function MiniCartDrawer() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useCustomerAuth();
  const {
    isCartOpen,
    closeCart,
    cart,
    updateQty,
    removeFromCart,
    totalCount,
    subtotalPaise,
    formattedSubtotal,
  } = useCart();

  if (!isCartOpen) return null;

  const FREE_SHIPPING_THRESHOLD_PAISE = 500000; // ₹5,000.00
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);
  const progressPercent = Math.min(100, Math.round((subtotalPaise / FREE_SHIPPING_THRESHOLD_PAISE) * 100));

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1A100B]/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={closeCart}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="h-16 px-6 bg-[#1A100B] text-white flex items-center justify-between border-b border-[#D9A441]/30">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-[#D9A441]" />
              <h2 className="  font-bold text-base tracking-wide">
                Your Atelier Bag ({totalCount})
              </h2>
            </div>
            <button
              type="button"
              onClick={closeCart}
              className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 transition-colors"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Indicator */}
          <div className="p-4 bg-[#F8F1E4] border-b border-[#E7DCC8]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-[#1A100B]">
                {remainingForFreeShipping === 0 ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    ✓ You unlocked Complimentary Insured Dispatch
                  </span>
                ) : (
                  <>
                    Add <span className="font-bold text-[#B07D2A]">{formatPaise(remainingForFreeShipping)}</span> more for Free Shipping
                  </>
                )}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{progressPercent}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D9A441] to-[#B27D31] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-6 divide-y divide-slate-100 space-y-4">
            {cart.length === 0 ? (
              <div className="py-20 text-center flex flex-col items-center justify-center">
                <ShoppingBag className="w-12 h-12 text-slate-300 stroke-[1.2] mb-3" />
                <h3 className="  font-bold text-lg text-[#1A100B]">Your Bag is Empty</h3>
                <p className="text-xs text-slate-500 max-w-xs mt-1 leading-relaxed">
                  Explore our curated bridal edits and authentic handwoven silks to add to your luxury wardrobe.
                </p>
                <Button
                  size="sm"
                  onClick={closeCart}
                  className="mt-6 bg-[#1A100B] text-white hover:bg-[#1A100B]/90"
                >
                  Continue Shopping
                </Button>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.variantId || `${item.sku}-${item.color}-${item.size}`} className="pt-4 first:pt-0 flex gap-4">
                  {/* Thumbnail */}
                  <div className="w-20 h-24 bg-slate-100 rounded-sm overflow-hidden shrink-0 border border-slate-200">
                    <img
                      src={item.image || '/placeholder-garment.jpg'}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h4 className="  font-semibold text-xs text-[#1A100B] line-clamp-1">
                        {item.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Size: <span className="font-bold text-slate-700">{item.size}</span>
                        {item.color && (
                          <> &bull; Color: <span className="text-slate-700">{typeof item.color === 'object' ? item.color.name : item.color}</span></>
                        )}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="  font-bold text-xs text-[#1A100B]">
                          {formatPaise(item.pricePaise)}
                        </span>
                        {item.mrpPaise && item.mrpPaise > item.pricePaise && (
                          <span className="text-[10px] text-slate-400 line-through">
                            {formatPaise(item.mrpPaise)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Qty & Remove */}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center border border-slate-200 rounded-sm bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(item.variantId || item.sku, item.qty - 1)}
                          className="p-1 text-slate-500 hover:text-[#1A100B] hover:bg-slate-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono font-semibold text-slate-800">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          disabled={typeof item.availableStock === 'number' && item.availableStock > 0 && item.qty >= item.availableStock}
                          onClick={() => {
                            if (typeof item.availableStock === 'number' && item.qty >= item.availableStock) {
                              toast.info(`Only ${item.availableStock} in stock.`);
                              return;
                            }
                            updateQty(item.variantId || item.sku, item.qty + 1);
                          }}
                          className="p-1 text-slate-500 hover:text-[#1A100B] hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId || item.sku)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Checkout CTA */}
          {cart.length > 0 && (
            <div className="p-6 bg-[#F8F1E4] border-t border-[#E7DCC8] space-y-4">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="  font-bold text-[#1A100B]">{formattedSubtotal}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Insured Shipping & Taxes</span>
                  <span>{remainingForFreeShipping === 0 ? 'Complimentary' : 'Calculated at checkout'}</span>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <Link
                  to="/cart"
                  onClick={closeCart}
                  className="w-full text-center py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xs text-xs font-semibold tracking-wider transition-colors"
                >
                  View Full Cart
                </Link>
                <Button
                  className="w-full bg-[#2A1810] hover:bg-[#1E110B] text-white font-medium py-3 rounded-xs shadow-md flex items-center justify-center gap-2"
                  onClick={() => {
                    const stockViolation = cart.find(
                      (i) => typeof i.availableStock === 'number' && i.availableStock < 999 && (i.availableStock <= 0 || i.qty > i.availableStock)
                    );
                    if (stockViolation) {
                      toast.error(`'${stockViolation.name || 'An item'}' exceeds available stock. Please review your cart.`);
                      navigate('/cart');
                      closeCart();
                      return;
                    }
                    closeCart();
                    if (!isAuthenticated) {
                      navigate('/login?redirect=/checkout');
                    } else {
                      navigate('/checkout');
                    }
                  }}
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D9A441]" />
                <span>100% Authentic Haute Couture &bull; Secure Encrypted Checkout</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

