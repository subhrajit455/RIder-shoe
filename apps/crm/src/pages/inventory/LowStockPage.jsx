import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Badge,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { inventoryService } from '../../services/inventory.service';
import {
  AlertTriangle,
  Plus,
  Layers,
  ArrowRight,
  TrendingDown,
  ShoppingBag,
  CheckCircle2,
} from 'lucide-react';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function LowStockPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchLowStock = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
        outOfStockOnly: outOfStockOnly ? 'true' : undefined,
      };

      const res = await inventoryService.listLowStock(params);
      const list = extractList(res);
      setItems(list);
      setTotal(res?.meta?.total ?? (Array.isArray(res) ? res.length : list.length));
    } catch (err) {
      addToast({
        title: 'Failed to load low stock alerts',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, outOfStockOnly, addToast]);

  useEffect(() => {
    fetchLowStock();
  }, [fetchLowStock]);

  const oosCount = items.filter((item) => (item.stock || item.currentStock || 0) === 0).length;
  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Low Stock & Out-of-Stock Alerts
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              {total} Variants At Risk
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Variants reaching or below minimum procurement threshold. Receive stock batches to replenish inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/batches')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Layers className="h-4 w-4 mr-1.5 text-slate-400" />
            Batch Lineage
          </Button>

          <Button
            size="sm"
            onClick={() => navigate('/inventory/receive')}
            className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Receive Stock
          </Button>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Low Stock Variants
            </span>
            <span className="text-2xl font-serif font-bold text-amber-700 mt-1 block">
              {total}
            </span>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Completely Out of Stock
            </span>
            <span className="text-2xl font-serif font-bold text-rose-700 mt-1 block">
              {oosCount}
            </span>
          </div>
          <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
            <TrendingDown className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Replenishment Mode
            </span>
            <span className="text-sm font-semibold text-[#001244] mt-1 block">
              Strict FIFO Linchpin
            </span>
          </div>
          <div className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-[#001244]">
            <ShoppingBag className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Filter Toggle */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setOutOfStockOnly(false);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              !outOfStockOnly
                ? 'bg-[#001244] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Low Stock Alerts ({total})
          </button>

          <button
            type="button"
            onClick={() => {
              setOutOfStockOnly(true);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              outOfStockOnly
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Out of Stock Only (0 units)
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Variant SKU & Garment</th>
                <th className="py-3 px-4">Size & Color</th>
                <th className="py-3 px-4">Current Stock</th>
                <th className="py-3 px-4">Threshold</th>
                <th className="py-3 px-4">Risk Status</th>
                <th className="py-3 px-4 text-right">Replenishment Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-12" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-12" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-16 rounded-full" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">All variants adequately stocked!</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      No garments currently fall below minimum procurement thresholds.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const stock = item.stock ?? item.currentStock ?? 0;
                  const threshold = item.lowStockThreshold ?? item.threshold ?? 5;
                  const isOOS = stock === 0;

                  return (
                    <tr key={item._id || item.variantId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="font-mono font-bold text-[#001244] block">
                            {item.sku || item.variantSku || '—'}
                          </span>
                          <span className="text-[10px] text-slate-500 block truncate max-w-xs">
                            {item.productName || item.product?.name || 'Garment'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">{item.size || '—'}</span>
                          {item.colorName ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {item.colorName}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-sm">
                        <span className={isOOS ? 'text-rose-600' : 'text-amber-600'}>
                          {stock}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">
                        {threshold} units
                      </td>

                      <td className="py-3 px-4">
                        {isOOS ? (
                          <Badge variant="danger" className="text-[10px]">OUT OF STOCK</Badge>
                        ) : (
                          <Badge variant="warning" className="text-[10px]">LOW STOCK</Badge>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          onClick={() => navigate('/inventory/receive')}
                          className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold text-xs"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Receive Stock
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{' '}
            <span className="font-semibold text-[#001244]">
              {items.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> items
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Prev
            </Button>

            <span className="font-mono text-xs text-slate-700 px-1 font-semibold">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LowStockPage;
