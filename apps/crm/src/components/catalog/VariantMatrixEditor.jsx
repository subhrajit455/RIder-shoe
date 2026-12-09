import React, { useState, useEffect } from 'react';
import { Button, Input, Badge } from '@younora/shared-ui';
import { paiseToRupees, rupeesToPaise } from '@younora/shared-ui';
import { Sparkles, AlertTriangle, Plus, X, Trash2 } from 'lucide-react';

const STANDARD_SIZES = ['FREE SIZE', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', '32', '34', '36', '50ML', '100ML'];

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
  const [batchTargetColor, setBatchTargetColor] = useState('ALL');

  // Combined list of all available sizes (standard + custom + any already in variants)
  const allAvailableSizes = Array.from(new Set([...STANDARD_SIZES, ...customSizes, ...activeSizes]));

  // Auto-generate unique SKU: SLUG-COLOR-SIZE
  const generateSku = (colorName, size) => {
    const colorToken = (colorName || 'CLR').substring(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const slugToken = (productSlug || 'PROD').substring(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return `${slugToken}-${colorToken}-${size}`;
  };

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

  // Bulk matrix generator across all colors and sizes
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
          nextVariants.push({
            size,
            color: { name: color.name, code: color.code || color.hex },
            batchNo: color.batchNo || '',
            sku: generateSku(color.name, size),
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

  // Add a single size to a specific color
  const handleAddSizeToColor = (color, size) => {
    const colorName = color.name || color;
    const exists = variants.some(
      (v) => (v.color?.name === colorName || v.color === colorName) && v.size === size
    );
    if (exists) return;

    // Borrow pricing from an existing variant of the same color if available
    const sibling = variants.find(
      (v) => (v.color?.name === colorName || v.color === colorName) && v.mrp > 0
    );

    const newVariant = {
      size,
      color: { name: colorName, code: color.code || color.hex },
      batchNo: color.batchNo || sibling?.batchNo || '',
      sku: generateSku(colorName, size),
      mrp: sibling?.mrp || 0,
      sellingPrice: sibling?.sellingPrice || 0,
      costPrice: sibling?.costPrice || 0,
      stock: 0,
      isActive: true,
    };
    onChange([...variants, newVariant]);
  };

  // Remove a single size from a specific color
  const handleRemoveSizeFromColor = (color, size) => {
    const colorName = color.name || color;
    const updated = variants.filter(
      (v) => !((v.color?.name === colorName || v.color === colorName) && v.size === size)
    );
    onChange(updated);
  };

  // Toggle size for a specific color
  const handleToggleSizeForColor = (color, size) => {
    const colorName = color.name || color;
    const exists = variants.some(
      (v) => (v.color?.name === colorName || v.color === colorName) && v.size === size
    );
    if (exists) {
      handleRemoveSizeFromColor(color, size);
    } else {
      handleAddSizeToColor(color, size);
    }
  };

  // Add all available sizes to a specific color
  const handleAddAllSizesToColor = (color) => {
    const colorName = color.name || color;
    const existingSizes = new Set(
      variants
        .filter((v) => (v.color?.name === colorName || v.color === colorName))
        .map((v) => v.size)
    );
    const toAdd = allAvailableSizes.filter((sz) => !existingSizes.has(sz));
    if (toAdd.length === 0) return;

    const sibling = variants.find(
      (v) => (v.color?.name === colorName || v.color === colorName) && v.mrp > 0
    );

    const newVariants = toAdd.map((size) => ({
      size,
      color: { name: colorName, code: color.code || color.hex },
      batchNo: color.batchNo || sibling?.batchNo || '',
      sku: generateSku(colorName, size),
      mrp: sibling?.mrp || 0,
      sellingPrice: sibling?.sellingPrice || 0,
      costPrice: sibling?.costPrice || 0,
      stock: 0,
      isActive: true,
    }));
    onChange([...variants, ...newVariants]);
  };

  // Clear all sizes for a specific color
  const handleClearSizesForColor = (color) => {
    const colorName = color.name || color;
    const updated = variants.filter(
      (v) => !(v.color?.name === colorName || v.color === colorName)
    );
    onChange(updated);
  };

  // Delete a specific variant by index
  const handleDeleteVariant = (indexToDelete) => {
    const updated = variants.filter((_, idx) => idx !== indexToDelete);
    onChange(updated);
  };

  // Safely sync variants when colors change in Step 2:
  // Remove variants for colors that were deleted, without wiping out per-color custom sizes!
  useEffect(() => {
    if (colors.length > 0) {
      const validColorNames = new Set(colors.map((c) => c.name));
      const hasOrphaned = variants.some((v) => !validColorNames.has(v.color?.name || v.color));
      if (hasOrphaned) {
        const cleaned = variants.filter((v) => validColorNames.has(v.color?.name || v.color));
        onChange(cleaned);
      }
    }
  }, [colors]);

  const handleUpdateVariant = (index, field, value) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const handleBatchFillPrice = (type, targetColorName = null) => {
    const scope = targetColorName ? `for ${targetColorName}` : 'across all variants';
    const promptVal = window.prompt(`Enter ${type} in Rupees (₹) to apply ${scope}:`);
    if (!promptVal || isNaN(Number(promptVal))) return;

    const paiseVal = rupeesToPaise(promptVal);
    const updated = variants.map((v) => {
      const vColor = v.color?.name || v.color;
      if (targetColorName && vColor !== targetColorName) {
        return v;
      }
      return {
        ...v,
        [type === 'MRP' ? 'mrp' : type === 'Selling Price' ? 'sellingPrice' : 'costPrice']: paiseVal,
      };
    });
    onChange(updated);
  };

  const handleBatchFillStock = (targetColorName = null) => {
    const scope = targetColorName ? `for ${targetColorName}` : 'across all variants';
    const promptVal = window.prompt(`Enter Stock (Units) to apply ${scope}:`);
    if (promptVal === null || promptVal === '' || isNaN(Number(promptVal))) return;
    const stockVal = Math.max(0, parseInt(promptVal, 10));
    const updated = variants.map((v) => {
      const vColor = v.color?.name || v.color;
      if (targetColorName && vColor !== targetColorName) {
        return v;
      }
      return { ...v, stock: stockVal };
    });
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

      {/* Color-Wise Size Allocation Section */}
      {colors.length > 0 && (
        <div className="p-4 bg-white border border-[#E2E8F0] rounded-xl space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#001244] flex items-center gap-1.5">
                Color-Wise Size Allocation
              </h4>
              <p className="text-xs text-[#64748B] mt-0.5">
                Add or remove sizes specifically for a particular color without affecting other colors.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {colors.map((color) => {
              const colorName = color.name;
              const colorCode = color.code || color.hex || '#000000';
              const colorVariants = variants.filter(
                (v) => (v.color?.name === colorName || v.color === colorName)
              );
              const activeColorSizes = new Set(colorVariants.map((v) => v.size));

              return (
                <div
                  key={colorName}
                  className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  {/* Color swatch & details */}
                  <div className="flex items-center gap-2.5 shrink-0 min-w-[160px]">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shadow-inner shrink-0"
                      style={{ backgroundColor: colorCode }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0F172A]">{colorName}</span>
                        {color.batchNo && (
                          <span className="font-mono text-[10px] font-bold text-[#001244] bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {color.batchNo}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#64748B]">
                        {activeColorSizes.size} size(s) assigned
                      </span>
                    </div>
                  </div>

                  {/* Size chips for this specific color */}
                  <div className="flex flex-wrap items-center gap-1.5 flex-1 md:justify-center">
                    {allAvailableSizes.map((size) => {
                      const isAssigned = activeColorSizes.has(size);
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => handleToggleSizeForColor(color, size)}
                          title={
                            isAssigned
                              ? `Remove size ${size} from ${colorName}`
                              : `Add size ${size} to ${colorName}`
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all flex items-center gap-1 ${
                            isAssigned
                              ? 'bg-[#001244] text-white border-[#001244] shadow-xs hover:bg-rose-700 hover:border-rose-700'
                              : 'bg-white text-slate-600 border-dashed border-slate-300 hover:border-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <span>{size}</span>
                          {isAssigned ? (
                            <X className="w-3 h-3 text-slate-300" />
                          ) : (
                            <Plus className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick color actions */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddAllSizesToColor(color)}
                      className="h-7 text-[11px] px-2"
                      title={`Add all sizes to ${colorName}`}
                    >
                      + All Sizes
                    </Button>
                    {activeColorSizes.size > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleClearSizesForColor(color)}
                        className="h-7 text-[11px] px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        title={`Remove all sizes for ${colorName}`}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Batch Operations Bar */}
      {variants.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-slate-50 via-white to-amber-50/20 border border-[#E2E8F0] rounded-xl shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#0F172A] flex items-center gap-1.5 font-bold">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" /> Quick Batch Fill:
            </span>
            {colors.length > 1 && (
              <select
                value={batchTargetColor}
                onChange={(e) => setBatchTargetColor(e.target.value)}
                className="h-8 text-xs border border-slate-300 rounded-lg px-2.5 bg-white text-[#0F172A] font-semibold outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] shadow-2xs cursor-pointer"
              >
                <option value="ALL">Apply to: All Colors ({colors.length})</option>
                {colors.map((c) => (
                  <option key={c.name} value={c.name}>
                    Apply to: {c.name} only
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleBatchFillPrice('MRP', batchTargetColor === 'ALL' ? null : batchTargetColor)}
              className="h-8 text-xs font-medium bg-white hover:bg-slate-50 border-slate-200"
            >
              Fill MRP
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleBatchFillPrice('Selling Price', batchTargetColor === 'ALL' ? null : batchTargetColor)}
              className="h-8 text-xs font-medium bg-white hover:bg-slate-50 border-slate-200"
            >
              Fill Selling Price
            </Button>
            {canViewCost && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBatchFillPrice('Cost Price', batchTargetColor === 'ALL' ? null : batchTargetColor)}
                className="h-8 text-xs font-medium bg-white hover:bg-slate-50 border-slate-200"
              >
                Fill Cost Price
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleBatchFillStock(batchTargetColor === 'ALL' ? null : batchTargetColor)}
              className="h-8 text-xs font-medium bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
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
          className={`border rounded-xl overflow-hidden bg-white shadow-xs ${
            errors.variants ? 'border-rose-400 ring-1 ring-rose-300' : 'border-[#E2E8F0]'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-3.5 min-w-[160px]">Variant (Color / Size)</th>
                  <th className="py-3 px-3 min-w-[130px]">Batch #</th>
                  <th className="py-3 px-3 min-w-[180px]">SKU</th>
                  <th className="py-3 px-3 w-36 min-w-[145px]">MRP (₹)</th>
                  <th className="py-3 px-3 w-36 min-w-[145px]">Selling Price (₹)</th>
                  {canViewCost && <th className="py-3 px-3 w-36 min-w-[145px]">Cost Price (₹)</th>}
                  <th className="py-3 px-3 w-28 min-w-[100px] text-center">Stock</th>
                  <th className="py-3 px-2 w-16 text-center">Active</th>
                  <th className="py-3 px-3 min-w-[110px] text-center">Validation</th>
                  <th className="py-3 px-3 w-14 text-center">Action</th>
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
                    <tr
                      key={idx}
                      className="hover:bg-amber-50/15 transition-colors group border-b border-[#F1F5F9] last:border-b-0"
                    >
                      {/* Color & Size */}
                      <td className="py-2.5 px-3.5 whitespace-nowrap min-w-[160px]">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs shrink-0"
                            style={{ backgroundColor: v.color?.code || colorObj?.code || colorObj?.hex || '#000000' }}
                          />
                          <span className="font-semibold text-[#0F172A]">{v.color?.name || 'Color'}</span>
                          <span className="text-slate-300">/</span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-[#001244] font-bold text-[11px] font-mono border border-slate-200">
                            {v.size}
                          </span>
                        </div>
                      </td>

                      {/* Color Batch Number */}
                      <td className="py-2.5 px-3 whitespace-nowrap min-w-[130px]">
                        <span className="font-mono text-[11px] font-bold text-[#001244] bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 uppercase inline-block">
                          {currentBatchNo}
                        </span>
                      </td>

                      {/* SKU */}
                      <td className="py-2 px-3 min-w-[180px]">
                        <input
                          type="text"
                          placeholder="e.g. SLUG-CLR-SZ"
                          value={v.sku || ''}
                          onChange={(e) => handleUpdateVariant(idx, 'sku', e.target.value)}
                          className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono font-medium text-[#0F172A] uppercase placeholder:text-slate-400 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] outline-none transition-colors"
                        />
                      </td>

                      {/* MRP */}
                      <td className="py-2 px-3 min-w-[145px]">
                        <div className="relative flex items-center">
                          <span className="absolute left-2 text-slate-400 text-xs font-semibold pointer-events-none select-none">
                            ₹
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={v.mrp ? paiseToRupees(v.mrp) : ''}
                            onChange={(e) =>
                              handleUpdateVariant(idx, 'mrp', rupeesToPaise(e.target.value))
                            }
                            className={`w-full h-8 pl-5 pr-2 rounded-md border text-xs font-mono font-semibold transition-colors outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                              mrpVal <= 0
                                ? 'border-amber-300 bg-amber-50/20 text-slate-700 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]'
                                : 'border-slate-300 bg-white text-[#0F172A] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Selling Price */}
                      <td className="py-2 px-3 min-w-[145px]">
                        <div className="relative flex items-center">
                          <span className="absolute left-2 text-slate-400 text-xs font-semibold pointer-events-none select-none">
                            ₹
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={v.sellingPrice ? paiseToRupees(v.sellingPrice) : ''}
                            onChange={(e) =>
                              handleUpdateVariant(
                                idx,
                                'sellingPrice',
                                rupeesToPaise(e.target.value)
                              )
                            }
                            className={`w-full h-8 pl-5 pr-2 rounded-md border text-xs font-mono font-semibold transition-colors outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                              isPriceInvalid
                                ? 'border-rose-500 bg-rose-50/30 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                                : sellVal <= 0
                                ? 'border-amber-300 bg-amber-50/20 text-slate-700 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]'
                                : 'border-slate-300 bg-white text-[#0F172A] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Cost Price (Guarded) */}
                      {canViewCost && (
                        <td className="py-2 px-3 min-w-[145px]">
                          <div className="relative flex items-center">
                            <span className="absolute left-2 text-slate-400 text-xs font-semibold pointer-events-none select-none">
                              ₹
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={v.costPrice ? paiseToRupees(v.costPrice) : ''}
                              onChange={(e) =>
                                handleUpdateVariant(
                                  idx,
                                  'costPrice',
                                  rupeesToPaise(e.target.value)
                                )
                              }
                              className="w-full h-8 pl-5 pr-2 rounded-md border border-slate-300 bg-white text-xs font-mono font-semibold text-[#0F172A] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>
                        </td>
                      )}

                      {/* Stock (Units) */}
                      <td className="py-2 px-3 min-w-[95px]">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={v.stock ?? ''}
                          onChange={(e) =>
                            handleUpdateVariant(
                              idx,
                              'stock',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="w-full h-8 px-2 rounded-md border border-slate-300 bg-slate-50 text-xs font-mono font-bold text-center text-[#001244] focus:bg-white focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </td>

                      {/* Active Toggle */}
                      <td className="py-2 px-2 text-center w-14">
                        <input
                          type="checkbox"
                          checked={v.isActive !== false}
                          onChange={(e) =>
                            handleUpdateVariant(idx, 'isActive', e.target.checked)
                          }
                          className="w-4 h-4 rounded border-[#CBD5E1] text-[#0F172A] focus:ring-[#D4AF37] cursor-pointer"
                        />
                      </td>

                      {/* Validation Status */}
                      <td className="py-2 px-3 text-center min-w-[120px]">
                        {isPriceInvalid ? (
                          <Badge variant="danger" size="sm" className="inline-flex items-center gap-1 font-semibold">
                            <AlertTriangle className="w-3 h-3 shrink-0" /> Price &gt; MRP
                          </Badge>
                        ) : canViewCost && v.costPrice && sellVal > 0 && sellVal < v.costPrice ? (
                          <Badge variant="danger" size="sm" className="inline-flex items-center gap-1 font-semibold">
                            <AlertTriangle className="w-3 h-3 shrink-0" /> Below Cost
                          </Badge>
                        ) : isMissingRequired ? (
                          <Badge variant="warning" size="sm" className="font-semibold">
                            Incomplete
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm" className="font-semibold">
                            Ready
                          </Badge>
                        )}
                      </td>

                      {/* Delete Variant Action */}
                      <td className="py-2 px-3 text-center w-14">
                        <button
                          type="button"
                          onClick={() => handleDeleteVariant(idx)}
                          title={`Remove ${v.color?.name || v.color} / ${v.size}`}
                          aria-label={`Remove ${v.color?.name || v.color} / ${v.size}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
