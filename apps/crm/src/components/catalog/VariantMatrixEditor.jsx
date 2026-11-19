import React, { useState, useEffect } from 'react';
import { Button, Input, Badge } from '@younora/shared-ui';
import { paiseToRupees, rupeesToPaise } from '@younora/shared-ui';
import { Sparkles, AlertTriangle, Plus, X } from 'lucide-react';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREE_SIZE'];

export function VariantMatrixEditor({
  productSlug = '',
  colors = [],
  variants = [],
  onChange,
  canViewCost = false,
  errors = {},
}) {
  // Derive active sizes present in the current variant list
  const activeSizes = Array.from(new Set(variants.map((v) => v.size).filter(Boolean)));
  const [customSizes, setCustomSizes] = useState([]);
  const [newSizeInput, setNewSizeInput] = useState('');

  // Combined list of all available sizes (standard + custom + any already in variants)
  const allAvailableSizes = Array.from(new Set([...STANDARD_SIZES, ...customSizes, ...activeSizes]));

  const handleAddCustomSize = () => {
    const trimmed = newSizeInput.trim().toUpperCase();
    if (!trimmed) return;
    if (!allAvailableSizes.includes(trimmed)) {
      setCustomSizes((prev) => [...prev, trimmed]);
    }
    if (!activeSizes.includes(trimmed)) {
      rebuildMatrix([...activeSizes, trimmed], colors);
    }
    setNewSizeInput('');
  };

  const handleRemoveCustomSize = (sizeToRemove) => {
    setCustomSizes((prev) => prev.filter((s) => s !== sizeToRemove));
    if (activeSizes.includes(sizeToRemove)) {
      rebuildMatrix(activeSizes.filter((s) => s !== sizeToRemove), colors);
    }
  };

  const handleToggleSize = (size) => {
    let nextSizes;
    if (activeSizes.includes(size)) {
      nextSizes = activeSizes.filter((s) => s !== size);
    } else {
      nextSizes = [...activeSizes, size];
    }
    rebuildMatrix(nextSizes, colors);
  };

  const rebuildMatrix = (targetSizes, targetColors) => {
    const nextVariants = [];

    targetColors.forEach((color) => {
      targetSizes.forEach((size) => {
        // Look for existing variant to preserve values
        const existing = variants.find(
          (v) => (v.color?.name === color.name || v.color === color.name) && v.size === size
        );

        if (existing) {
          nextVariants.push({
            ...existing,
            batchNo: color.batchNo || existing.batchNo || '',
          });
        } else {
          // Auto-generate unique SKU: SLUG-COLOR-SIZE
          const colorToken = (color.name || 'CLR').substring(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const slugToken = (productSlug || 'PROD').substring(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const autoSku = `${slugToken}-${colorToken}-${size}`;

          nextVariants.push({
            size,
            color: { name: color.name, code: color.code || color.hex },
            batchNo: color.batchNo || '',
            sku: autoSku,
            mrp: 0,
            sellingPrice: 0,
            costPrice: 0,
            stock: 0,
            isActive: true,
          });
        }
      });
    });

    onChange(nextVariants);
  };

  // Re-sync if colors change
  useEffect(() => {
    if (colors.length > 0 && activeSizes.length > 0) {
      // Check if any color is missing or removed
      const currentColors = colors.map((c) => c.name);
      const variantColors = Array.from(
        new Set(variants.map((v) => v.color?.name || v.color))
      );

      const isMismatch =
        currentColors.some((c) => !variantColors.includes(c)) ||
        variantColors.some((c) => !currentColors.includes(c));

      if (isMismatch) {
        rebuildMatrix(activeSizes, colors);
      }
    }
  }, [colors]);

  const handleUpdateVariant = (index, field, value) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const handleBatchFillPrice = (type) => {
    const promptVal = window.prompt(`Enter ${type} in Rupees (₹) to apply to all variants:`);
    if (!promptVal || isNaN(Number(promptVal))) return;

    const paiseVal = rupeesToPaise(promptVal);
    const updated = variants.map((v) => ({
      ...v,
      [type === 'MRP' ? 'mrp' : type === 'Selling Price' ? 'sellingPrice' : 'costPrice']: paiseVal,
    }));
    onChange(updated);
  };

  const handleBatchFillStock = () => {
    const promptVal = window.prompt('Enter Stock (Units) to apply across all variants:');
    if (promptVal === null || promptVal === '' || isNaN(Number(promptVal))) return;
    const stockVal = Math.max(0, parseInt(promptVal, 10));
    const updated = variants.map((v) => ({ ...v, stock: stockVal }));
    onChange(updated);
  };

  return (
    <div className="space-y-6">
      {/* Header and Size Selector Strip */}
      <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Variant Matrix Generator</h3>
            <label className="text-xs text-[#64748B] block mt-0.5">
              Select Garment Sizes to generate Color × Size combinations:
            </label>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => rebuildMatrix(allAvailableSizes, colors)}
              className="text-xs"
            >
              Select All Sizes
            </Button>
            {activeSizes.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => rebuildMatrix([], colors)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Clear
              </Button>
            )}
            <span className="text-xs text-[#64748B]">
              {activeSizes.length} size(s) active × {colors.length} color(s) ={' '}
              <span className="font-semibold text-[#0F172A]">
                {activeSizes.length * colors.length} variant(s)
              </span>
            </span>
          </div>
        </div>

        {/* Size Pills + Add Custom Size Input */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {allAvailableSizes.map((size) => {
            const isSelected = activeSizes.includes(size);
            const isCustom = customSizes.includes(size);
            return (
              <div key={size} className="relative inline-flex items-center">
                <button
                  type="button"
                  onClick={() => handleToggleSize(size)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  <span>{size}</span>
                </button>
                {isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveCustomSize(size);
                    }}
                    title={`Remove custom size ${size}`}
                    className="ml-1 p-0.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-slate-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Quick Add Custom Size Field */}
          <div className="flex items-center gap-1.5 ml-2">
            <Input
              placeholder="e.g. 6XL, 38, Custom"
              value={newSizeInput}
              onChange={(e) => setNewSizeInput(e.target.value)}
              className="h-7 text-xs w-36 px-2"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomSize();
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCustomSize}
              className="h-7 px-2.5 text-xs flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Size
            </Button>
          </div>
        </div>
      </div>

      {/* Batch Operations Bar */}
      {variants.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-[#E2E8F0] rounded-lg">
          <span className="text-xs text-[#64748B] flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" /> Batch Populate Pricing:
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleBatchFillPrice('MRP')}
            >
              Fill MRP
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleBatchFillPrice('Selling Price')}
            >
              Fill Selling Price
            </Button>
            {canViewCost && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBatchFillPrice('Cost Price')}
              >
                Fill Cost Price
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBatchFillStock}
              className="bg-amber-50/50 border-amber-300 text-amber-800 hover:bg-amber-100"
            >
              Fill Stock Units
            </Button>
          </div>
        </div>
      )}

      {/* Matrix Table */}
      {variants.length === 0 ? (
        <div
          className={`text-center py-10 border border-dashed rounded-xl bg-white ${
            errors.variants ? 'border-rose-400 bg-rose-50/20' : 'border-[#CBD5E1]'
          }`}
        >
          <p className="text-sm font-medium text-[#64748B]">No variants generated yet.</p>
          <p className="text-xs text-[#94A3B8] mt-1">
            Ensure you have added at least one Color in Step 2 and selected at least one Size above.
          </p>
          {errors.variants && (
            <p className="text-xs text-rose-600 font-semibold mt-2">{errors.variants}</p>
          )}
        </div>
      ) : (
        <div
          className={`border rounded-xl overflow-hidden bg-white shadow-sm ${
            errors.variants ? 'border-rose-400 ring-1 ring-rose-300' : 'border-[#E2E8F0]'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold">
                  <th className="py-3 px-3">Variant (Color / Size)</th>
                  <th className="py-3 px-3">Batch #</th>
                  <th className="py-3 px-3">SKU</th>
                  <th className="py-3 px-3">MRP (₹)</th>
                  <th className="py-3 px-3">Selling Price (₹)</th>
                  {canViewCost && <th className="py-3 px-3">Cost Price (₹)</th>}
                  <th className="py-3 px-3">Stock (Units)</th>
                  <th className="py-3 px-3">Active</th>
                  <th className="py-3 px-3">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {variants.map((v, idx) => {
                  const mrpVal = Number(v.mrp || 0);
                  const sellVal = Number(v.sellingPrice || 0);
                  const isPriceInvalid = sellVal > mrpVal && mrpVal > 0;
                  const isMissingRequired = !v.sku || mrpVal <= 0 || sellVal <= 0;
                  const colorObj = colors.find((c) => c.name === (v.color?.name || v.color));
                  const currentBatchNo = v.batchNo || colorObj?.batchNo || '—';

                  return (
                    <tr key={idx} className="hover:bg-[#F8FAFC]/50 transition-colors">
                      {/* Color & Size */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: v.color?.code || colorObj?.code || '#000000' }}
                          />
                          <span className="font-medium text-[#0F172A]">{v.color?.name || 'Color'}</span>
                          <span className="text-[#94A3B8]">/</span>
                          <span className="font-semibold text-[#0F172A]">{v.size}</span>
                        </div>
                      </td>

                      {/* Color Batch Number */}
                      <td className="py-2 px-3">
                        <span className="font-mono text-[11px] font-bold text-[#001244] bg-slate-100 px-2 py-0.5 rounded border border-slate-200 uppercase whitespace-nowrap">
                          {currentBatchNo}
                        </span>
                      </td>

                      {/* SKU */}
                      <td className="py-2 px-3 w-40">
                        <Input
                          size="sm"
                          value={v.sku || ''}
                          onChange={(e) => handleUpdateVariant(idx, 'sku', e.target.value)}
                        />
                      </td>

                      {/* MRP */}
                      <td className="py-2 px-3 w-28">
                        <Input
                          size="sm"
                          type="number"
                          placeholder="0.00"
                          value={v.mrp ? paiseToRupees(v.mrp) : ''}
                          onChange={(e) =>
                            handleUpdateVariant(idx, 'mrp', rupeesToPaise(e.target.value))
                          }
                          className={mrpVal <= 0 ? 'border-amber-300' : ''}
                        />
                      </td>

                      {/* Selling Price */}
                      <td className="py-2 px-3 w-28">
                        <Input
                          size="sm"
                          type="number"
                          placeholder="0.00"
                          value={v.sellingPrice ? paiseToRupees(v.sellingPrice) : ''}
                          onChange={(e) =>
                            handleUpdateVariant(
                              idx,
                              'sellingPrice',
                              rupeesToPaise(e.target.value)
                            )
                          }
                          className={isPriceInvalid ? 'border-rose-500 bg-rose-50/20' : ''}
                        />
                      </td>

                      {/* Cost Price (Guarded) */}
                      {canViewCost && (
                        <td className="py-2 px-3 w-28">
                          <Input
                            size="sm"
                            type="number"
                            placeholder="0.00"
                            value={v.costPrice ? paiseToRupees(v.costPrice) : ''}
                            onChange={(e) =>
                              handleUpdateVariant(
                                idx,
                                'costPrice',
                                rupeesToPaise(e.target.value)
                              )
                            }
                          />
                        </td>
                      )}

                      {/* Stock (Units) */}
                      <td className="py-2 px-3 w-28">
                        <Input
                          size="sm"
                          type="number"
                          min="0"
                          placeholder="0"
                          value={v.stock ?? ''}
                          onChange={(e) =>
                            handleUpdateVariant(
                              idx,
                              'stock',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="font-mono text-center font-bold text-[#001244] bg-slate-50 focus:bg-white"
                        />
                      </td>

                      {/* Active Toggle */}
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={v.isActive !== false}
                          onChange={(e) =>
                            handleUpdateVariant(idx, 'isActive', e.target.checked)
                          }
                          className="w-4 h-4 rounded border-[#CBD5E1] text-[#0F172A] focus:ring-[#D4AF37]"
                        />
                      </td>

                      {/* Validation Status */}
                      <td className="py-3 px-4">
                        {isPriceInvalid ? (
                          <Badge variant="danger" size="sm" className="flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Price &gt; MRP
                          </Badge>
                        ) : canViewCost && v.costPrice && sellVal > 0 && sellVal < v.costPrice ? (
                          <Badge variant="danger" size="sm" className="flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Below Cost
                          </Badge>
                        ) : isMissingRequired ? (
                          <Badge variant="warning" size="sm">
                            Incomplete
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            Ready
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
