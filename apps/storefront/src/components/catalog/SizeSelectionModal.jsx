import React, { useState, useEffect } from 'react';
import { X, Ruler, Check, ShoppingBag, ArrowRight } from 'lucide-react';
import { formatPaise, Button } from '@younora/shared-ui';

/**
 * Responsive Size Selection Popup
 * - On Mobile (< md): Slides up smoothly as a Bottom Sheet from the bottom edge.
 * - On Desktop (>= md): Displays as an elegant, centered luxury modal dialog.
 */
export function SizeSelectionModal({
  isOpen,
  onClose,
  sizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
  selectedSize,
  onSelectSize,
  onConfirm,
  actionIntent = 'add_to_bag', // 'add_to_bag' | 'buy_now'
  productName,
  primaryImage,
  sellingPrice,
  mrp,
  selectedColor,
  onOpenSizeGuide,
  sizeStockMap = null,
  isOutOfStock = false,
}) {
  const [activeSize, setActiveSize] = useState(selectedSize || null);
  const [validationError, setValidationError] = useState(false);

  // Sync activeSize when modal opens or selectedSize changes
  useEffect(() => {
    if (isOpen) {
      setActiveSize(selectedSize || null);
      setValidationError(false);
    }
  }, [isOpen, selectedSize]);

  // Lock body scroll and listen for Escape key
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSizeClick = (sz) => {
    setActiveSize(sz);
    setValidationError(false);
    if (typeof onSelectSize === 'function') {
      onSelectSize(sz);
    }
  };

  const handleProceed = () => {
    if (!activeSize) {
      setValidationError(true);
      return;
    }
    const currentStock = sizeStockMap
      ? (sizeStockMap[activeSize] ?? sizeStockMap[String(activeSize).toUpperCase()] ?? 0)
      : 1;
    if (sizeStockMap !== null && currentStock <= 0) {
      setValidationError(true);
      return;
    }
    if (isOutOfStock) return;
    if (typeof onConfirm === 'function') {
      onConfirm(activeSize);
    }
  };

  const isBuyNow = actionIntent === 'buy_now';
  const colorName = typeof selectedColor === 'object' ? selectedColor?.name : selectedColor;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#001244]/65 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Responsive Wrapper: Bottom-aligned on Mobile, Centered on Desktop */}
      <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 pointer-events-none">
        {/* Modal / Bottom Sheet Card */}
        <div
          role="dialog"
          aria-modal="true"
          className="w-full md:max-w-md bg-white rounded-t-2xl md:rounded-xl shadow-2xl border-t md:border border-[#EDE8DF] flex flex-col pointer-events-auto max-h-[85vh] md:max-h-[90vh] overflow-hidden transform transition-all duration-300 ease-out animate-in slide-in-from-bottom md:slide-in-from-bottom-0 md:fade-in md:zoom-in-95"
        >
          {/* Mobile Drag Indicator */}
          <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5 mb-1 md:hidden shrink-0" />

          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-100 shrink-0">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-[#001244] uppercase tracking-wider">
                Select Size
              </h3>
              <p className="text-[11px] text-slate-500">
                Please choose your size to proceed
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close size selector"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Content (Scrollable if needed) */}
          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
            {/* Product Summary Snippet */}
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7DCC8]/60">
              {primaryImage ? (
                <img
                  src={primaryImage}
                  alt={productName || 'Garment'}
                  className="w-12 h-12 rounded-md object-cover border border-[#E2E6EE] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-md bg-slate-200 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <h4 className="font-bold text-xs sm:text-sm text-[#001244] truncate">
                  {productName}
                </h4>
                {colorName && (
                  <p className="text-[10px] sm:text-[11px] text-slate-500">
                    Color: <span className="font-medium text-slate-700">{colorName}</span>
                  </p>
                )}
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-bold text-xs sm:text-sm text-[#001244]">
                    {formatPaise(sellingPrice || 0)}
                  </span>
                  {mrp > sellingPrice && (
                    <span className="text-[10px] text-slate-400 line-through">
                      {formatPaise(mrp)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Size Options & Size Guide */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#001244] uppercase tracking-wider">
                  Available Sizes
                </span>
                {typeof onOpenSizeGuide === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSizeGuide();
                    }}
                    className="text-[11px] text-[#9A6700] hover:underline font-semibold flex items-center gap-1"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Guide</span>
                  </button>
                )}
              </div>

              {/* Size Pills Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {sizes.map((sz) => {
                  const isSelected = activeSize === sz;
                  const displayLabel = sz === 'FREE_SIZE' ? 'Free Size' : sz;
                  const stockForSz = sizeStockMap ? (sizeStockMap[sz] ?? sizeStockMap[String(sz).toUpperCase()] ?? 0) : null;
                  const isSoldOut = sizeStockMap !== null && stockForSz <= 0;

                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={isSoldOut}
                      onClick={() => !isSoldOut && handleSizeClick(sz)}
                      className={`h-11 rounded-lg text-xs font-bold transition-all border flex flex-col items-center justify-center relative ${isSoldOut
                        ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed line-through'
                        : isSelected
                        ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-sm ring-2 ring-[#001244]/20'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37] hover:bg-slate-50'
                        }`}
                      title={isSoldOut ? `Sold Out in ${colorName || 'this color'}` : `Select ${displayLabel}`}
                    >
                      <span className={isSoldOut ? 'line-through text-slate-300' : ''}>{displayLabel}</span>
                      {isSelected && (
                        <Check className="w-3 h-3 text-[#FFE7A8] absolute top-1 right-1" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Validation Warning */}
              {validationError && (
                <p className="text-[11px] text-rose-600 font-medium animate-in fade-in">
                  Please select one of the available sizes above to continue.
                </p>
              )}

              {/* Stock Status indicator */}
              <div className="flex items-center pt-1">
                {isOutOfStock || (sizeStockMap && activeSize && (sizeStockMap[activeSize] ?? 0) <= 0) ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    Out of Stock {colorName ? `in ${colorName}` : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check className="w-2.5 h-2.5" /> In Stock & Ready to Dispatch
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="ynr-size-sheet-footer p-3 sm:p-4 bg-slate-50 border-t border-slate-100 shrink-0">
            <Button
              type="button"
              onClick={handleProceed}
              disabled={isOutOfStock || (sizeStockMap !== null && activeSize && (sizeStockMap[activeSize] ?? 0) <= 0)}
              className={`w-full h-11 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 ${isBuyNow
                  ? 'bg-gradient-to-r from-[#D8A243] via-[#CA9338] to-[#B37B2B] hover:brightness-105'
                  : 'bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8]'
                }`}
            >
              {isBuyNow ? (
                <>
                  <span>{activeSize ? `Confirm & Buy Now (${activeSize})` : 'Confirm & Buy Now'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{activeSize ? `Confirm & Add to Bag (${activeSize})` : 'Add to Bag'}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SizeSelectionModal;
