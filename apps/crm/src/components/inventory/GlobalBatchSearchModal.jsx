import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button, Badge, Skeleton, formatPaise } from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventory.service';
import {
  Layers,
  ShoppingBag,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Building2,
  Calendar,
} from 'lucide-react';
import { BATCH_STATUS } from '@younora/shared-constants';

export function GlobalBatchSearchModal({ isOpen, onClose, initialQuery }) {
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');

  const [query, setQuery] = useState(initialQuery || '');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      handleSearch(initialQuery);
    }
  }, [initialQuery]);

  const handleSearch = async (searchTerm) => {
    const term = (searchTerm ?? query).trim();
    if (!term) return;

    setIsLoading(true);
    setError('');
    setResult(null);

    try {
      const res = await inventoryService.searchBatches(term);
      const data = res?.data || res;
      if (data && (data._id || (Array.isArray(data) && data.length > 0))) {
        setResult(Array.isArray(data) ? data[0] : data);
      } else {
        setError(`No active batch found matching "${term}".`);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Batch lookup failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case BATCH_STATUS.ACTIVE:
        return <Badge variant="success">ACTIVE</Badge>;
      case BATCH_STATUS.EXHAUSTED:
        return <Badge variant="outline" className="text-slate-500 border-slate-300">EXHAUSTED</Badge>;
      case BATCH_STATUS.QUARANTINED:
        return <Badge variant="warning">QUARANTINED</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Global Batch Lookup"
      description="Inspect batch lineage, FIFO allocation, and remaining availability."
      size="lg"
    >
      <div className="space-y-5">
        {/* Search Bar */}
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search Batch # (e.g., YN-2026-B001)..."
            className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#D4AF37] focus:bg-white text-[#001244] font-mono"
          />
          <Button
            size="sm"
            onClick={() => handleSearch()}
            disabled={isLoading || !query.trim()}
            className="bg-[#001244] text-white hover:bg-[#001c66]"
          >
            Search
          </Button>
        </div>

        {/* Results Area */}
        {isLoading ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div className="p-6 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#001244]">{error}</p>
            <p className="text-xs text-slate-500 mt-1">
              Verify the exact batch number format or browse the Batch Lineage ledger.
            </p>
          </div>
        ) : result ? (
          <div className="space-y-5">
            {/* Header Card */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[#D4AF37]" />
                  <span className="font-mono font-bold text-lg text-[#001244]">
                    {result.batchNo}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(result.batchNo)}
                    className="text-slate-400 hover:text-[#001244] p-1 rounded transition-colors"
                    title="Copy Batch Number"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <div>{renderStatusBadge(result.status)}</div>
              </div>

              {/* Linked Product Info */}
              {result.product ? (
                <div className="flex items-center gap-3">
                  {result.product.colors?.[0]?.images?.[0]?.url ? (
                    <img
                      src={result.product.colors[0].images[0].url}
                      alt={result.product.name}
                      className="h-12 w-10 object-cover rounded border border-slate-200"
                    />
                  ) : (
                    <div className="h-12 w-10 bg-slate-100 rounded border border-slate-200 flex items-center justify-center">
                      <Layers className="h-4 w-4 text-slate-400" />
                    </div>
                  )}
                  <div>
                    <h4 className="font-serif font-bold text-sm text-[#001244]">
                      {result.product.name}
                    </h4>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Category: {result.product.category?.name || '—'} &bull; Audience: {result.product.audience?.name || '—'}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Received</span>
                  <span className="text-lg font-serif font-bold text-[#001244]">
                    {result.unitsReceived || result.totalQtyReceived || 0}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Available</span>
                  <span className="text-lg font-serif font-bold text-emerald-700">
                    {result.unitsAvailable ?? result.totalQtyAvailable ?? 0}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Allocated / Sold</span>
                  <span className="text-lg font-serif font-bold text-indigo-700">
                    {result.unitsAllocated ?? result.totalQtyAllocated ?? 0}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Damaged / Adj.</span>
                  <span className="text-lg font-serif font-bold text-amber-700">
                    {result.unitsDamaged ?? 0}
                  </span>
                </div>
              </div>

              {/* Supplier & Cost Details */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Supplier: <strong className="text-slate-700">{result.supplier?.name || 'Direct Procurement'}</strong></span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Received: <strong className="text-slate-700">{result.receivedOn ? new Date(result.receivedOn).toLocaleDateString('en-IN') : '—'}</strong></span>
                </div>

                {canViewCost && typeof result.costPerUnit === 'number' ? (
                  <div className="text-amber-700 font-mono font-semibold">
                    Cost: {formatPaise(result.costPerUnit)}/unit
                  </div>
                ) : null}
              </div>
            </div>

            {/* Quick Actions Footer */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onClose}
                className="bg-white border-slate-300 text-slate-700"
              >
                Close
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  navigate(`/inventory/batches/${result._id}`);
                }}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                View Full Lineage
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export default GlobalBatchSearchModal;

