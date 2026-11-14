import React, { useState, useEffect } from 'react';
import { X, Check, DollarSign, AlertCircle, Info, Sparkles } from 'lucide-react';
import { formatPaise, Button, Input } from '@younora/shared-ui';

export function ResellingSheet({
  isOpen,
  onClose,
  orderTotalPaise = 0,
  initialConfig = { enabled: false, finalPricePaise: 0 },
  onConfirm,
  apiWarning = null,
}) {
  const [isReselling, setIsReselling] = useState(initialConfig.enabled || false);
  const [finalPriceRupees, setFinalPriceRupees] = useState(
    initialConfig.finalPricePaise ? initialConfig.finalPricePaise / 100 : ''
  );

  useEffect(() => {
    setIsReselling(initialConfig.enabled || false);
    if (initialConfig.finalPricePaise) {
      setFinalPriceRupees(initialConfig.finalPricePaise / 100);
    }
  }, [initialConfig, isOpen]);

  if (!isOpen) return null;

  const orderTotalRupees = orderTotalPaise / 100;
  const currentFinalRupees = Number(finalPriceRupees) || 0;
  const currentFinalPaise = Math.round(currentFinalRupees * 100);
  const calculatedMarginPaise = Math.max(0, currentFinalPaise - orderTotalPaise);

  // Validation rules
  const isBelowOrderTotal = isReselling && currentFinalPaise > 0 && currentFinalPaise < orderTotalPaise;
  const isZeroMargin = isReselling && currentFinalPaise === orderTotalPaise;
  const isValid = !isReselling || (currentFinalPaise > orderTotalPaise && !isBelowOrderTotal);

  const handleSave = () => {
    if (!isValid) return;

    onConfirm({
      enabled: isReselling,
      finalPrice: isReselling ? currentFinalPaise : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#001244]/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-4 text-center">
        <div className="w-full max-w-lg transform overflow-hidden rounded-t-xl sm:rounded-sm bg-white text-left align-middle shadow-2xl transition-all border border-[#D4AF37]/40 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
          {/* Header */}
          <div className="bg-[#001244] px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#D4AF37]" />
              <div>
                <h3 className="font-serif font-bold text-base text-white tracking-wide">
                  Reselling This Order?
                </h3>
                <p className="text-[11px] text-[#FFE7A8]/80 font-mono">
                  Earned margins are credited directly to your Reseller Wallet
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white rounded p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-6">
            {/* NO / YES Toggle Pills */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-2">
                Are you placing this order for your customer?
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsReselling(false)}
                  className={`py-3 px-4 rounded-xs border text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    !isReselling
                      ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                  }`}
                >
                  {!isReselling && <Check className="w-4 h-4 text-[#D4AF37]" />}
                  <span>No (Personal Order)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsReselling(true);
                    if (!finalPriceRupees) {
                      setFinalPriceRupees(orderTotalRupees + 1000); // sensible default margin
                    }
                  }}
                  className={`py-3 px-4 rounded-xs border text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    isReselling
                      ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#D4AF37]'
                  }`}
                >
                  {isReselling && <Check className="w-4 h-4 text-[#D4AF37]" />}
                  <span>Yes (Reseller Order)</span>
                </button>
              </div>
            </div>

            {/* Reseller Inputs when YES */}
            {isReselling && (
              <div className="space-y-5 p-4 bg-[#FAF7F2] rounded-sm border border-[#E2E6EE] animate-in fade-in duration-200">
                {/* Breakdown Row */}
                <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-200">
                  <span className="text-slate-600">Wholesale Order Total:</span>
                  <span className="font-mono font-bold text-[#001244]">
                    {formatPaise(orderTotalPaise)}
                  </span>
                </div>

                {/* Final Price Input */}
                <div>
                  <label htmlFor="final-collection-price-input" className="text-xs font-bold text-[#001244] block mb-1.5">
                    Customer Collection Price (₹ Final Price)
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Enter the total amount your customer will pay (Wholesale Total + Your Margin).
                  </p>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#001244]">
                      ₹
                    </span>
                    <Input
                      id="final-collection-price-input"
                      type="number"
                      min={orderTotalRupees + 1}
                      placeholder={`Min ₹${orderTotalRupees + 100}`}
                      value={finalPriceRupees}
                      onChange={(e) => setFinalPriceRupees(e.target.value)}
                      className="pl-8 text-sm font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Live Margin Calculation Card */}
                {calculatedMarginPaise > 0 && !isBelowOrderTotal && (
                  <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xs flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-emerald-900">
                        Your Earned Margin:
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-800">
                      +{formatPaise(calculatedMarginPaise)}
                    </span>
                  </div>
                )}

                {/* Validation warnings */}
                {isBelowOrderTotal && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xs flex items-start gap-2 text-xs text-[#C2273D]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Customer collection price must be higher than the wholesale order total ({formatPaise(orderTotalPaise)}).
                    </span>
                  </div>
                )}

                {isZeroMargin && (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xs flex items-start gap-2 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Your margin is currently ₹0. Please enter a markup price.</span>
                  </div>
                )}

                {apiWarning && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xs flex items-start gap-2 text-xs text-[#C2273D]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{apiWarning}</span>
                  </div>
                )}

                {/* Statutory Privacy & Transparency Notice */}
                <div className="p-3 bg-white border border-[#D4AF37]/40 rounded-xs flex items-start gap-2 text-[11px] text-slate-600 leading-relaxed">
                  <Info className="w-4 h-4 text-[#9A6700] shrink-0 mt-0.5" />
                  <span>
                    <strong>Statutory Privacy Guarantee:</strong> The Final Price ({formatPaise(currentFinalPaise || orderTotalPaise)}) will be printed on the customer-facing delivery invoice. Younora wholesale pricing, cost, and margin data are 100% redacted.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <Button
              onClick={handleSave}
              disabled={isReselling && (!currentFinalPaise || isBelowOrderTotal)}
              className="bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] text-xs font-bold uppercase tracking-wider px-6 py-2.5 rounded-xs disabled:opacity-50"
            >
              Confirm & Continue
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResellingSheet;

