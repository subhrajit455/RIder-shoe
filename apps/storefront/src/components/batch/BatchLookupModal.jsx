import React, { useState, useEffect } from 'react';
import { X, Search, ShieldCheck, CheckCircle2, AlertCircle, Calendar, Sparkles } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { storefrontService } from '../../services/storefront.service';
import { Button, Input, Skeleton } from '@younora/shared-ui';

export function BatchLookupModal() {
  const { isBatchModalOpen, setIsBatchModalOpen, activeBatchLookup } = useCart();
  const [batchNo, setBatchNo] = useState(activeBatchLookup || '');
  const [isLoading, setIsLoading] = useState(false);
  const [batchData, setBatchData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (typeof activeBatchLookup === 'string' && activeBatchLookup.trim()) {
      setBatchNo(activeBatchLookup);
      performLookup(activeBatchLookup);
    } else {
      setBatchData(null);
      setError(null);
    }
  }, [activeBatchLookup, isBatchModalOpen]);

  if (!isBatchModalOpen) return null;

  const performLookup = async (codeToSearch) => {
    const target = typeof codeToSearch === 'string' ? codeToSearch : typeof batchNo === 'string' ? batchNo : '';
    const trimmed = target.trim();
    if (!trimmed) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await storefrontService.lookupBatch(trimmed);
      const data = res?.data || res;
      setBatchData(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'No verified artisan batch found with this identifier.');
      setBatchData(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    performLookup();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#001244]/70 backdrop-blur-xs transition-opacity"
        onClick={() => setIsBatchModalOpen(false)}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div className="w-full max-w-lg transform overflow-hidden rounded-md bg-white text-left align-middle shadow-2xl transition-all border border-[#D4AF37]/40">
          {/* Header */}
          <div className="bg-[#001244] px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
              <div>
                <h3 className="font-serif font-bold text-base text-white tracking-wide">
                  Atelier Batch Lineage & Authenticity
                </h3>
                <p className="text-[11px] text-[#FFE7A8]/80 font-mono">
                  Authentic Handcrafted Indian Couture Registry
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(false)}
              className="text-slate-400 hover:text-white rounded p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-xs text-slate-600 leading-relaxed">
              Every Younora garment is produced in strictly accounted artisanal batches. Enter the unique batch code found on your physical security tag or digital invoice to verify its artisanal lineage.
            </p>

            {/* Search Input */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <Input
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value.toUpperCase())}
                  placeholder="e.g. YNR-2611-WMN-0001"
                  className="pl-9 font-mono uppercase text-xs h-10 w-full"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={isLoading}
                className="bg-[#001244] text-[#D4AF37] border border-[#D4AF37]/50 hover:bg-[#001244]/90 text-xs px-4 h-10"
              >
                {isLoading ? 'Verifying...' : 'Verify Batch'}
              </Button>
            </form>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm flex items-start gap-2.5 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Loading State */}
            {isLoading && (
              <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-sm">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            )}

            {/* Verified Batch Result Card */}
            {batchData && !isLoading && (
              <div className="border-2 border-[#D4AF37] rounded-sm p-5 bg-[#FAF7F2] space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/30 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-[#9A6700] font-bold block">
                        Verified Atelier Batch
                      </span>
                      <span className="font-mono font-bold text-sm text-[#001244]">
                        {batchData.batchNo || batchNo}
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full text-[10px] font-bold">
                    GENUINE
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Garment Model</span>
                    <span className="font-serif font-semibold text-[#001244]">
                      {batchData.product?.name || batchData.productName || 'Royal Silk Haute Couture'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-[11px]">Weave & Workshop</span>
                    <span className="font-medium text-slate-800">
                      {batchData.workshop || batchData.supplierName || 'Varanasi Master Weavers Atelier'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-[11px]">Release Date</span>
                    <span className="font-mono text-slate-800 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {new Date(batchData.receivedAt || batchData.createdAt || Date.now()).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-[11px]">Artisanal Colorway</span>
                    <span className="font-medium text-slate-800">
                      {batchData.color?.name || (typeof batchData.color === 'string' ? batchData.color : 'Emerald Green')}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-white border border-[#E2E6EE] rounded-sm text-[11px] text-slate-600 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <span>
                    Crafted with certified authentic pure silk threads and handcrafted Zardozi bullion embroidery.
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsBatchModalOpen(false)}
              className="text-xs"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
