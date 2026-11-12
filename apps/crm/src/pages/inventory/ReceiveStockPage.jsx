import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventory.service';
import { productService } from '../../services/product.service';
import {
  ArrowLeft,
  Layers,
  Building2,
  Calendar,
  IndianRupee,
  Plus,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function ReceiveStockPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');

  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Form Fields
  const [batchNo, setBatchNo] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierRef, setSupplierRef] = useState('');
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().split('T')[0]);
  const [defaultCostRupees, setDefaultCostRupees] = useState('');
  const [notes, setNotes] = useState('');

  // Per-variant receipt quantities and custom costs { [variantId]: { qty: number, costRupees: string } }
  const [variantInputs, setVariantInputs] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load products list for selection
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

  // When a product is chosen, fetch full details including variants
  useEffect(() => {
    if (!selectedProductId) {
      setSelectedProduct(null);
      setVariantInputs({});
      return;
    }

    async function loadProductDetails() {
      try {
        const res = await productService.getProduct(selectedProductId);
        const p = res?.data || res;
        setSelectedProduct(p);

        // Auto-generate batch number: YN-YYYY-B<random 3 digits>
        const year = new Date().getFullYear();
        const randNum = Math.floor(100 + Math.random() * 900);
        setBatchNo(`YN-${year}-B${randNum}`);

        // Initialize variant inputs with 0 qty
        const initial = {};
        if (Array.isArray(p.variants)) {
          p.variants.forEach((v) => {
            initial[v._id] = {
              qty: '',
              costRupees: v.costPrice ? (v.costPrice / 100).toString() : '',
            };
          });
        }
        setVariantInputs(initial);
      } catch (err) {
        addToast({
          title: 'Failed to load garment variants',
          message: err.response?.data?.message || err.message,
          type: 'error',
        });
      }
    }
    loadProductDetails();
  }, [selectedProductId, addToast]);

  const handleQtyChange = (variantId, val) => {
    setVariantInputs((prev) => ({
      ...prev,
      [variantId]: {
        ...prev[variantId],
        qty: val,
      },
    }));
  };

  const handleCostChange = (variantId, val) => {
    setVariantInputs((prev) => ({
      ...prev,
      [variantId]: {
        ...prev[variantId],
        costRupees: val,
      },
    }));
  };

  // Compute total units & investment
  const totalUnits = Object.values(variantInputs).reduce((sum, item) => {
    const q = parseInt(item.qty, 10);
    return sum + (isNaN(q) || q <= 0 ? 0 : q);
  }, 0);

  const totalInvestmentPaise = Object.values(variantInputs).reduce((sum, item) => {
    const q = parseInt(item.qty, 10);
    if (isNaN(q) || q <= 0) return sum;
    const costR = parseFloat(item.costRupees || defaultCostRupees || '0');
    const costPaise = Math.round(costR * 100);
    return sum + (isNaN(costPaise) ? 0 : q * costPaise);
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProductId) {
      addToast({
        title: 'Validation Error',
        message: 'Please select a couture garment to receive.',
        type: 'warning',
      });
      return;
    }

    if (totalUnits <= 0) {
      addToast({
        title: 'Validation Error',
        message: 'Please enter at least 1 unit to receive for at least one variant.',
        type: 'warning',
      });
      return;
    }

    // Build items array matching createBatchSchema
    const items = [];
    for (const [variantId, input] of Object.entries(variantInputs)) {
      const q = parseInt(input.qty, 10);
      if (q > 0) {
        const costR = parseFloat(input.costRupees || defaultCostRupees || '0');
        const costPaise = Math.round(costR * 100);
        items.push({
          variant: variantId,
          qtyReceived: q,
          costPerUnit: isNaN(costPaise) || costPaise < 0 ? 0 : costPaise,
        });
      }
    }

    const defaultCostPaise = defaultCostRupees ? Math.round(parseFloat(defaultCostRupees) * 100) : undefined;

    const payload = {
      product: selectedProductId,
      batchNo: batchNo.trim() || undefined,
      receivedOn: receivedOn ? new Date(receivedOn).toISOString() : undefined,
      supplier: {
        name: supplierName.trim() || 'Direct Procurement',
        ref: supplierRef.trim() || '',
      },
      costPerUnit: defaultCostPaise,
      items,
      notes: notes.trim() || undefined,
    };

    setIsSubmitting(true);
    try {
      const res = await inventoryService.createBatch(payload);
      addToast({
        title: 'Stock Received Successfully',
        message: `Batch ${res?.data?.batchNo || batchNo} created with ${totalUnits} units.`,
        type: 'success',
      });
      navigate('/inventory/batches');
    } catch (err) {
      addToast({
        title: 'Receive Stock Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      {/* Top Banner & Back Button */}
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
              Receive Stock into FIFO Batch
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Ingest procurement receipts, assign auto batch numbers, and allocate variant quantities.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Garment Selection */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Layers className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              Step 1: Select Couture Garment
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#001244] uppercase mb-1.5">
              Garment from Catalog *
            </label>
            <Select
              value={selectedProductId}
              placeholder={null}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-slate-50/70 border-slate-200 text-[#001244]"
            >
              <option value="">Choose Garment...</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.category?.name || 'Garment'} &bull; {p.variants?.length || 0} variants)
                </option>
              ))}
            </Select>
          </div>

          {selectedProduct ? (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
              {selectedProduct.colors?.[0]?.images?.[0]?.url ? (
                <img
                  src={selectedProduct.colors[0].images[0].url}
                  alt={selectedProduct.name}
                  className="h-12 w-10 object-cover rounded border border-slate-200"
                />
              ) : null}
              <div>
                <h4 className="font-serif font-bold text-sm text-[#001244]">
                  {selectedProduct.name}
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">
                  Audience: <strong className="text-[#B27D31]">{selectedProduct.audience?.name || '—'}</strong> &bull; Total Current Stock: {selectedProduct.totalStock || 0}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Step 2: Batch & Supplier Details */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
              Step 2: Batch Lineage & Supplier Metadata
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Batch Number *
              </label>
              <Input
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value.toUpperCase())}
                placeholder="e.g. YN-2026-B001"
                className="font-mono bg-slate-50 border-slate-200 uppercase font-semibold text-[#001244]"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Auto-generated or custom supplier batch code.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Receipt Date (IST) *
              </label>
              <Input
                type="date"
                value={receivedOn}
                onChange={(e) => setReceivedOn(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-700"
              />
            </div>

            {canViewCost ? (
              <div>
                <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                  Default Cost / Unit (₹)
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 1500.00"
                    value={defaultCostRupees}
                    onChange={(e) => setDefaultCostRupees(e.target.value)}
                    className="pl-7 bg-slate-50 border-slate-200 text-slate-800 font-mono"
                  />
                  <span className="absolute left-2.5 top-2.5 text-xs text-slate-400">₹</span>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Rule 7: Stored as integer paise.
                </span>
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Supplier Name
              </label>
              <Input
                placeholder="e.g. Varanasi Handloom Guild"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Supplier Invoice / Delivery Challan Ref
              </label>
              <Input
                placeholder="e.g. INV-2026-9843 or DC-4421"
                value={supplierRef}
                onChange={(e) => setSupplierRef(e.target.value)}
                className="bg-slate-50 border-slate-200 font-mono text-slate-800"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Quality Inspection & Receiving Notes
              </label>
              <Input
                placeholder="Zari inspection passed, pristine condition, double-checked hem stitching..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-slate-50 border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Step 3: Variant Quantities Grid */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#001244]">
                Step 3: Variant Stock Allocations
              </h2>
            </div>

            <div className="text-xs font-mono">
              Total Units: <strong className="text-emerald-700 text-sm font-bold">{totalUnits}</strong>
            </div>
          </div>

          {!selectedProduct ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">
              Please select a garment in Step 1 to load its variant matrix.
            </p>
          ) : selectedProduct.variants?.length === 0 ? (
            <p className="text-xs text-amber-700 py-6 text-center">
              This garment has no variants configured. Please add sizes and colors in the Garment Catalog first.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                  <tr>
                    <th className="py-2.5 px-3">Variant SKU</th>
                    <th className="py-2.5 px-3">Size & Color</th>
                    <th className="py-2.5 px-3">Current Stock</th>
                    <th className="py-2.5 px-3 w-32">Qty Receiving *</th>
                    {canViewCost ? <th className="py-2.5 px-3 w-36">Unit Cost (₹)</th> : null}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {selectedProduct.variants.map((v) => {
                    const currentInput = variantInputs[v._id] || { qty: '', costRupees: '' };

                    return (
                      <tr key={v._id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#001244]">
                          {v.sku}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">{v.size}</span>
                            {v.colorName ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                {v.colorName}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {v.stock || 0}
                        </td>
                        <td className="py-2.5 px-3">
                          <Input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={currentInput.qty}
                            onChange={(e) => handleQtyChange(v._id, e.target.value)}
                            className="h-8 text-xs font-mono bg-slate-50 border-slate-200 text-[#001244] font-bold text-center"
                          />
                        </td>
                        {canViewCost ? (
                          <td className="py-2.5 px-3">
                            <div className="relative">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder={defaultCostRupees || '0.00'}
                                value={currentInput.costRupees}
                                onChange={(e) => handleCostChange(v._id, e.target.value)}
                                className="h-8 pl-5 text-xs font-mono bg-slate-50 border-slate-200 text-amber-700 font-semibold"
                              />
                              <span className="absolute left-2 top-2 text-[10px] text-slate-400">₹</span>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Procurement Summary & Submit Bar */}
        <div className="p-5 rounded-xl bg-gradient-to-br from-[#001244] to-[#001d5c] text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] text-[#D4AF37] uppercase tracking-wider font-semibold block">
              Procurement Batch Summary
            </span>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <span>Units Ingesting: <strong className="text-white text-sm">{totalUnits}</strong></span>
              {canViewCost ? (
                <span>Total Investment: <strong className="text-[#E5C05B] text-sm">{formatPaise(totalInvestmentPaise)}</strong></span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/inventory/batches')}
              className="bg-transparent border-white/20 text-white hover:bg-white/10"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || totalUnits <= 0}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-bold hover:brightness-105 shadow-sm"
            >
              {isSubmitting ? 'Receiving Stock...' : 'Confirm Receipt into FIFO'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ReceiveStockPage;
