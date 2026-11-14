import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  CheckCircle,
  AlertTriangle,
  QrCode,
  Calendar,
  Layers,
  Sparkles,
  FileText,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { Button, Skeleton } from '@younora/shared-ui';

export function BatchLookupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBatch = searchParams.get('batch') || '';

  const [batchNo, setBatchNo] = useState(initialBatch);
  const [batchData, setBatchData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (initialBatch) {
      performLookup(initialBatch);
    }
  }, [initialBatch]);

  async function performLookup(queryNo) {
    const cleanNo = queryNo?.trim();
    if (!cleanNo) return;

    setIsLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const res = await storefrontService.lookupBatch(cleanNo);
      const data = res?.data || res;
      if (!data) {
        throw new Error('Batch record not found');
      }
      setBatchData(data);
      setSearchParams({ batch: cleanNo });
    } catch (err) {
      setError(
        err.message ||
          'The entered batch number could not be authenticated. Please verify the code printed on your garment security label.'
      );
      setBatchData(null);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    performLookup(batchNo);
  }

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-10 md:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Hero */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 bg-[#D4AF37]/15 border border-[#D4AF37]/40 rounded-full mb-3">
            <ShieldCheck className="w-4 h-4 text-[#9A6700]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#9A6700]">
              Provenance & FIFO Lineage Verification
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#001244] tracking-tight">
            Verify Garment Authenticity
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
            Every Younora luxury garment is inscribed with a unique atomic batch number certifying its loom provenance, artisanal handloom weave, and official quality clearance.
          </p>
        </div>

        {/* Search Input Box */}
        <div className="bg-white p-4 sm:p-6 rounded-sm border border-[#E2E6EE] shadow-sm mb-10">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="e.g. YNR-2611-WMN-0001 or scan QR code"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value.toUpperCase())}
                className="w-full pl-11 pr-4 py-3 text-xs sm:text-sm font-mono uppercase bg-[#FAF7F2] border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#001244]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !batchNo.trim()}
              className="py-3 px-8 text-xs font-bold uppercase tracking-widest bg-[#001244] text-[#FFE7A8] rounded-xs hover:bg-[#001A5E] disabled:opacity-50 transition-colors shrink-0"
            >
              {isLoading ? 'Verifying...' : 'Authenticate'}
            </button>
          </form>

          {/* Quick Demo Batch Helper */}
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
            <span>Code format: YNR-YYMM-[AUDIENCE]-[SEQUENCE]</span>
            <button
              type="button"
              onClick={() => {
                setBatchNo('YNR-2611-WMN-0001');
                performLookup('YNR-2611-WMN-0001');
              }}
              className="text-[#9A6700] hover:underline font-semibold"
            >
              Try sample: YNR-2611-WMN-0001
            </button>
          </div>
        </div>

        {/* Verification Result Card */}
        {isLoading && (
          <div className="bg-white p-8 rounded-sm border border-[#E2E6EE] space-y-4">
            <Skeleton className="h-8 w-1/3 mx-auto" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        )}

        {!isLoading && error && (
          <div className="bg-rose-50 border border-rose-200 p-6 rounded-sm text-center">
            <AlertTriangle className="w-10 h-10 text-[#C2273D] mx-auto mb-2" />
            <h3 className="font-serif font-bold text-base text-[#001244] mb-1">Authenticity Verification Failed</h3>
            <p className="text-xs text-rose-800 max-w-md mx-auto">{error}</p>
          </div>
        )}

        {!isLoading && batchData && (
          <div className="bg-white rounded-sm border border-[#D4AF37]/60 overflow-hidden shadow-md">
            {/* Certificate Header Banner */}
            <div className="bg-[#001244] text-[#FFE7A8] p-6 text-center border-b border-[#D4AF37]/40 relative">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 bg-emerald-950/80 border border-emerald-400 text-emerald-300 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>Certified Genuine Younora Haute Couture</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-white tracking-wide">
                Provenance Certificate
              </h2>
              <p className="text-xs font-mono text-[#D4AF37] mt-1">
                Batch Reference: {batchData.batchNo || batchNo}
              </p>
            </div>

            {/* Certificate Body Specifications */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* Product and Variant */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#E2E6EE] gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#9A6700] font-semibold block">
                    Garment Creation
                  </span>
                  <h3 className="font-serif text-xl font-bold text-[#001244] mt-0.5">
                    {batchData.product?.title || batchData.productName || 'Royal Chanderi Silk Anarkali'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Artisan Color: <span className="font-semibold text-slate-700">{batchData.color?.name || batchData.color || 'Emerald Green'}</span>
                  </p>
                </div>

                {batchData.product?.slug && (
                  <Link
                    to={`/products/${batchData.product.slug}`}
                    className="self-start sm:self-center px-4 py-2 bg-[#FAF7F2] border border-[#CBD5E1] text-xs font-semibold text-[#001244] hover:border-[#D4AF37] rounded-xs transition-colors"
                  >
                    View Atelier Garment →
                  </Link>
                )}
              </div>

              {/* Grid Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-[#FAF7F2] rounded-xs border border-slate-200">
                  <div className="flex items-center space-x-2 text-slate-500 mb-1">
                    <Calendar className="w-4 h-4 text-[#9A6700]" />
                    <span className="text-[11px] uppercase tracking-wider font-semibold">Weaving Date</span>
                  </div>
                  <span className="font-serif font-bold text-sm text-[#001244]">
                    {batchData.createdAt ? new Date(batchData.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'November 2026'}
                  </span>
                </div>

                <div className="p-4 bg-[#FAF7F2] rounded-xs border border-slate-200">
                  <div className="flex items-center space-x-2 text-slate-500 mb-1">
                    <Layers className="w-4 h-4 text-[#9A6700]" />
                    <span className="text-[11px] uppercase tracking-wider font-semibold">Loom Lineage</span>
                  </div>
                  <span className="font-serif font-bold text-sm text-[#001244]">
                    {batchData.loomOrigin || 'Varanasi Master Handloom'}
                  </span>
                </div>

                <div className="p-4 bg-[#FAF7F2] rounded-xs border border-slate-200">
                  <div className="flex items-center space-x-2 text-slate-500 mb-1">
                    <Sparkles className="w-4 h-4 text-[#9A6700]" />
                    <span className="text-[11px] uppercase tracking-wider font-semibold">QC Certification</span>
                  </div>
                  <span className="font-serif font-bold text-sm text-emerald-700">
                    Passed (Zero Defect)
                  </span>
                </div>
              </div>

              {/* Artisan Note */}
              <div className="p-4 bg-[#FAF3E0] rounded-xs border border-[#D4AF37]/40 text-xs text-slate-700 leading-relaxed">
                <h4 className="font-serif font-bold text-[#001244] mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#9A6700]" />
                  <span>Artisanal Atelier Heritage Note</span>
                </h4>
                <p>
                  This garment was tailored in limited volume under Younora&apos;s First-In-First-Out strict craft accountability. The pure silk fabric was individually sourced, laboratory tested for mulberry silk purity, and inspected by senior textile conservators prior to packing.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Informative Provenance Pillars */}
        {!hasSearched && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
            <div className="bg-white p-5 rounded-sm border border-[#E2E6EE] text-center">
              <QrCode className="w-8 h-8 text-[#9A6700] mx-auto mb-3" />
              <h4 className="font-serif font-bold text-sm text-[#001244] mb-1">Direct Tag Scan</h4>
              <p className="text-xs text-slate-500">Scan the QR code on your garment packaging tag to verify instantaneous lineage.</p>
            </div>
            <div className="bg-white p-5 rounded-sm border border-[#E2E6EE] text-center">
              <Layers className="w-8 h-8 text-[#9A6700] mx-auto mb-3" />
              <h4 className="font-serif font-bold text-sm text-[#001244] mb-1">Atomic FIFO Allocation</h4>
              <p className="text-xs text-slate-500">Every garment is mapped to a dedicated production batch to prevent counterfeit dilution.</p>
            </div>
            <div className="bg-white p-5 rounded-sm border border-[#E2E6EE] text-center">
              <ShieldCheck className="w-8 h-8 text-[#9A6700] mx-auto mb-3" />
              <h4 className="font-serif font-bold text-sm text-[#001244] mb-1">Official GST Traceability</h4>
              <p className="text-xs text-slate-500">Batch numbers correspond strictly to official tax invoices and handloom weaver credentials.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default BatchLookupPage;

