import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  useToast,
} from '@younora/shared-ui';
import { inventoryService } from '../../services/inventory.service';
import { productService } from '../../services/product.service';
import {
  ArrowLeft,
  SlidersHorizontal,
  AlertTriangle,
  History,
  Layers,
  MinusCircle,
  PlusCircle,
} from 'lucide-react';
import { ADJUSTMENT_REASON } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function StockAdjustmentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const prefilledBatchId = searchParams.get('batch') || '';

  // Form State
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);

  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(prefilledBatchId);

  const [direction, setDirection] = useState('DEDUCT'); // 'DEDUCT' or 'ADD'
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(ADJUSTMENT_REASON.STOCK_RECONCILIATION);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load products list
  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await productService.listProducts({ limit: 100 });
        setProducts(extractList(res));
      } catch {
        // silent
      }
    }
    loadProducts();
  }, []);

  // When prefilledBatchId is provided, fetch batch to pre-select garment
  useEffect(() => {
    if (prefilledBatchId) {
      async function loadBatchInfo() {
        try {
          const res = await inventoryService.getBatch(prefilledBatchId);
          const b = res?.data || res;
          if (b?.product?._id || b?.product) {
            setSelectedProductId(b.product._id || b.product);
          }
        } catch {
          // silent
        }
      }
      loadBatchInfo();
    }
  }, [prefilledBatchId]);

  // Load product details & its batches when selectedProductId changes
  useEffect(() => {
    if (!selectedProductId) {
      setSelectedProduct(null);
      setSelectedVariantId('');
      setSelectedVariant(null);
      setBatches([]);
      return;
    }

    async function loadProductAndBatches() {
      try {
        const [prodRes, batchRes] = await Promise.all([
          productService.getProduct(selectedProductId),
          inventoryService.listBatches({ product: selectedProductId, limit: 50 }),
        ]);

        const p = prodRes?.data || prodRes;
        setSelectedProduct(p);
        setBatches(extractList(batchRes));

        // Auto-select first variant if only 1 exists
        if (p.variants?.length === 1) {
          setSelectedVariantId(p.variants[0]._id);
          setSelectedVariant(p.variants[0]);
        }
      } catch {
        // silent
      }
    }
    loadProductAndBatches();
  }, [selectedProductId]);

  // Track variant object when selectedVariantId changes
  useEffect(() => {
    if (selectedProduct?.variants && selectedVariantId) {
      const v = selectedProduct.variants.find((item) => item._id === selectedVariantId);
      setSelectedVariant(v || null);
    } else {
      setSelectedVariant(null);
    }
  }, [selectedProduct, selectedVariantId]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedVariantId) {
      addToast({
        title: 'Validation Error',
        message: 'Please select a garment variant to adjust.',
        type: 'warning',
      });
      return;
    }

    const numQty = parseInt(qty, 10);
    if (isNaN(numQty) || numQty <= 0) {
      addToast({
        title: 'Validation Error',
        message: 'Quantity must be a positive integer greater than zero.',
        type: 'warning',
      });
      return;
    }

    if (!note.trim() || note.trim().length < 3) {
      addToast({
        title: 'Audit Note Required',
        message: 'A descriptive reason (min 3 characters) is required for inventory audit ledger.',
        type: 'warning',
      });
      return;
    }

    // Adjust quantity sign based on direction
    const finalQty = direction === 'DEDUCT' ? -numQty : numQty;

    // Check if deducting more than available
    if (direction === 'DEDUCT' && selectedVariant && numQty > (selectedVariant.stock || 0)) {
      addToast({
        title: 'Warning',
        message: `Deducting ${numQty} units exceeds current stock (${selectedVariant.stock || 0}). Proceeding will drive variant stock negative.`,
        type: 'warning',
      });
    }

    const payload = {
      variant: selectedVariantId,
      batch: selectedBatchId || null,
      qty: finalQty,
      reason,
      note: note.trim(),
    };

    setIsSubmitting(true);
    try {
      await inventoryService.adjustStock(payload);
      addToast({
        title: 'Stock Adjusted Successfully',
        message: `${direction === 'DEDUCT' ? 'Deducted' : 'Added'} ${numQty} units. Movement ledger updated.`,
        type: 'success',
      });
      navigate('/inventory/movements');
    } catch (err) {
      addToast({
        title: 'Adjustment Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-16">
      {/* Top Banner & Back */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/inventory/batches')}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div>
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Stock Adjustments Desk
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Reconcile physical counts, record shrinkage, damage write-offs, or found inventory units.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/inventory/movements')}
          className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          <History className="h-4 w-4 mr-1.5 text-slate-400" />
          Movement Ledger
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Warning Notice */}
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-800 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <span className="font-bold block">Immutable Audit Ledger Policy</span>
            <p>
              Stock adjustments execute inside a database transaction with automatic FIFO balance checks. An irreversible entry will be written to the stock movement ledger with your staff ID and timestamp.
            </p>
          </div>
        </div>

        {/* Step 1: Garment & Variant Picker */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Layers className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              1. Select Garment & Specific Variant
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Couture Garment *
              </label>
              <Select
                value={selectedProductId}
                placeholder={null}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-[#001244]"
              >
                <option value="">Choose Garment...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Variant (Size / Color) *
              </label>
              <Select
                value={selectedVariantId}
                placeholder={null}
                disabled={!selectedProduct}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-[#001244]"
              >
                <option value="">Choose Variant...</option>
                {(selectedProduct?.variants || []).map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.sku} &bull; Size {v.size} ({v.colorName || 'Default'}) &bull; Stock: {v.stock || 0}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Target Batch Lineage (Optional)
              </label>
              <Select
                value={selectedBatchId}
                placeholder={null}
                disabled={batches.length === 0}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-[#001244] font-mono text-xs"
              >
                <option value="">Any Active Batch (FIFO auto-allocated)</option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.batchNo} &bull; Available: {b.unitsAvailable ?? b.totalQtyAvailable ?? 0} &bull; Supplier: {b.supplier?.name || 'Direct'}
                  </option>
                ))}
              </Select>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Leave empty to let the system automatically adjust against the oldest open FIFO batch.
              </span>
            </div>
          </div>
        </div>

        {/* Step 2: Direction, Quantity & Reason */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <SlidersHorizontal className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              2. Adjustment Operation & Audit Reason
            </h2>
          </div>

          {/* Direction Toggle Pills */}
          <div>
            <label className="block text-xs font-semibold text-[#001244] uppercase mb-2">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDirection('DEDUCT')}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  direction === 'DEDUCT'
                    ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-xs ring-1 ring-rose-200'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <MinusCircle className="h-4 w-4 text-rose-600" />
                Deduct Stock (Shrinkage / Damage / Theft)
              </button>

              <button
                type="button"
                onClick={() => setDirection('ADD')}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  direction === 'ADD'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-xs ring-1 ring-emerald-200'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <PlusCircle className="h-4 w-4 text-emerald-600" />
                Add Stock (Found Inventory / Audit Surplus)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Units to {direction === 'DEDUCT' ? 'Deduct' : 'Add'} *
              </label>
              <Input
                type="number"
                min="1"
                placeholder="e.g. 2"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="bg-slate-50 border-slate-200 font-mono font-bold text-base text-[#001244]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Audit Reason Code *
              </label>
              <Select
                value={reason}
                placeholder={null}
                onChange={(e) => setReason(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-slate-800"
              >
                <option value={ADJUSTMENT_REASON.STOCK_RECONCILIATION}>
                  Stock Reconciliation (Physical count discrepancy)
                </option>
                <option value={ADJUSTMENT_REASON.DAMAGE_WRITE_OFF}>
                  Damage Write-Off (Stained, torn, unrepairable)
                </option>
                <option value={ADJUSTMENT_REASON.QUARANTINE}>
                  Quarantine (Pending inspection / lab analysis)
                </option>
                <option value={ADJUSTMENT_REASON.THEFT_LOSS}>
                  Theft / Disappeared Stock
                </option>
                <option value={ADJUSTMENT_REASON.OTHER}>Other (Custom explanation)</option>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Mandatory Audit Note * (min 3 characters)
              </label>
              <Input
                placeholder="Physical stock audit found 1 missing unit on rack B-4..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/batches')}
            className="bg-white border-slate-300 text-slate-700"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting || !selectedVariantId || !qty || !note.trim()}
            className={`${
              direction === 'DEDUCT'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            } font-semibold`}
          >
            {isSubmitting
              ? 'Recording Adjustment...'
              : `${direction === 'DEDUCT' ? 'Confirm Stock Deduction' : 'Confirm Stock Addition'}`}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default StockAdjustmentsPage;
