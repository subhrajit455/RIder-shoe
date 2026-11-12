import React, { useEffect } from 'react';
import { Button, Input, Badge } from '@younora/shared-ui';
import { paiseToRupees, rupeesToPaise } from '@younora/shared-ui';
import { Sparkles, AlertTriangle } from 'lucide-react';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREE_SIZE'];

export function VariantMatrixEditor({
  productSlug = '',
  colors = [],
  variants = [],
  onChange,
  canViewCost = false,
}) {
  // Derive active sizes present in the current variant list
  const activeSizes = Array.from(new Set(variants.map((v) => v.size).filter(Boolean)));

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
          nextVariants.push(existing);
        } else {
          // Auto-generate unique SKU: SLUG-COLOR-SIZE
          const colorToken = (color.name || 'CLR').substring(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const slugToken = (productSlug || 'PROD').substring(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '');
          const autoSku = `${slugToken}-${colorToken}-${size}`;

          nextVariants.push({
            size,
            color: { name: color.name, code: color.code },
            sku: autoSku,
            mrp: 0,
            sellingPrice: 0,
            costPrice: 0,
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
              onClick={() => rebuildMatrix(STANDARD_SIZES, colors)}
              className="text-xs"
            >
              Select All Sizes
            </Button>
            <span className="text-xs text-[#64748B]">
              {activeSizes.length} size(s) active × {colors.length} color(s) ={' '}
              <span className="font-semibold text-[#0F172A]">
                {activeSizes.length * colors.length} variant(s)
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {STANDARD_SIZES.map((size) => {
            const isSelected = activeSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => handleToggleSize(size)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  isSelected
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]'
                }`}
              >
                {size}
              </button>
            );
          })}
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
          </div>
        </div>
      )}

      {/* Matrix Table */}
      {variants.length === 0 ? (
        <div className="text-center py-10 border border-dashed border-[#CBD5E1] rounded-xl bg-white">
          <p className="text-sm font-medium text-[#64748B]">No variants generated yet.</p>
          <p className="text-xs text-[#94A3B8] mt-1">
            Ensure you have added at least one Color in Step 2 and selected at least one Size above.
          </p>
        </div>
      ) : (
        <div className="border border-[#E2E8F0] rounded-xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold">
                  <th className="py-3 px-4">Variant (Color / Size)</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">MRP (₹)</th>
                  <th className="py-3 px-4">Selling Price (₹)</th>
                  {canViewCost && <th className="py-3 px-4">Cost Price (₹)</th>}
                  <th className="py-3 px-4">Active</th>
                  <th className="py-3 px-4">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {variants.map((v, idx) => {
                  const mrpVal = Number(v.mrp || 0);
                  const sellVal = Number(v.sellingPrice || 0);
                  const isPriceInvalid = sellVal > mrpVal && mrpVal > 0;
                  const isMissingRequired = !v.sku || mrpVal <= 0 || sellVal <= 0;

                  return (
                    <tr key={idx} className="hover:bg-[#F8FAFC]/50 transition-colors">
                      {/* Color & Size */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: v.color?.code || '#000000' }}
                          />
                          <span className="font-medium text-[#0F172A]">{v.color?.name || 'Color'}</span>
                          <span className="text-[#94A3B8]">/</span>
                          <span className="font-semibold text-[#0F172A]">{v.size}</span>
                        </div>
                      </td>

                      {/* SKU */}
                      <td className="py-2 px-4 w-44">
                        <Input
                          size="sm"
                          value={v.sku || ''}
                          onChange={(e) => handleUpdateVariant(idx, 'sku', e.target.value)}
                        />
                      </td>

                      {/* MRP */}
                      <td className="py-2 px-4 w-32">
                        <Input
                          size="sm"
                          type="number"
                          placeholder="0.00"
                          value={v.mrp ? paiseToRupees(v.mrp) : ''}
                          onChange={(e) =>
                            handleUpdateVariant(idx, 'mrp', rupeesToPaise(e.target.value))
                          }
                        />
                      </td>

                      {/* Selling Price */}
                      <td className="py-2 px-4 w-32">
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
                        />
                      </td>

                      {/* Cost Price (Guarded) */}
                      {canViewCost && (
                        <td className="py-2 px-4 w-32">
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
