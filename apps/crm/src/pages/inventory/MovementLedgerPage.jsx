import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Select,
  Badge,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { inventoryService } from '../../services/inventory.service';
import {
  History,
  Layers,
  SlidersHorizontal,
  Plus,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { STOCK_MOVEMENT_TYPE } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function MovementLedgerPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();

  const batchFilterParam = searchParams.get('batch') || '';

  const [movements, setMovements] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [typeFilter, setTypeFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState(batchFilterParam);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMovements = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
      };
      if (typeFilter) params.type = typeFilter;
      if (batchFilter) params.batch = batchFilter;

      const res = await inventoryService.listMovements(params);
      const items = extractList(res);
      setMovements(items);
      setTotal(res?.meta?.total ?? (Array.isArray(res) ? res.length : items.length));
    } catch (err) {
      addToast({
        title: 'Failed to load movement ledger',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, typeFilter, batchFilter, addToast]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  const renderTypeBadge = (type) => {
    switch (type) {
      case STOCK_MOVEMENT_TYPE.RECEIVE:
        return <Badge variant="info">RECEIPT</Badge>;
      case STOCK_MOVEMENT_TYPE.SALE:
        return <Badge variant="outline" className="text-purple-700 border-purple-200 bg-purple-50">SALE</Badge>;
      case STOCK_MOVEMENT_TYPE.RETURN_RESTOCK:
        return <Badge variant="success">RETURN RESTOCK</Badge>;
      case STOCK_MOVEMENT_TYPE.DAMAGE:
        return <Badge variant="danger">DAMAGE</Badge>;
      case STOCK_MOVEMENT_TYPE.ADJUST:
        return <Badge variant="warning">ADJUSTMENT</Badge>;
      case STOCK_MOVEMENT_TYPE.RESERVE:
        return <Badge variant="outline" className="text-amber-700 border-amber-200">RESERVE</Badge>;
      case STOCK_MOVEMENT_TYPE.RELEASE:
        return <Badge variant="outline" className="text-slate-600 border-slate-200">RELEASE</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Stock Movement Audit Ledger
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Events
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Complete immutable transaction ledger tracking every stock delta across receipts, orders, and adjustments.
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
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/adjustments')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4 mr-1.5 text-slate-400" />
            Adjust Stock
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

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={typeFilter}
            placeholder={null}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 text-xs bg-slate-50 border-slate-200 text-[#001244] w-48"
          >
            <option value="">All Movement Types</option>
            <option value={STOCK_MOVEMENT_TYPE.RECEIVE}>Purchase Receipts</option>
            <option value={STOCK_MOVEMENT_TYPE.SALE}>Order Allocations / Sales</option>
            <option value={STOCK_MOVEMENT_TYPE.RETURN_RESTOCK}>Return Restocking</option>
            <option value={STOCK_MOVEMENT_TYPE.ADJUST}>Manual Adjustments</option>
            <option value={STOCK_MOVEMENT_TYPE.DAMAGE}>Damages & Shrinkage</option>
            <option value={STOCK_MOVEMENT_TYPE.RESERVE}>Cart / Checkout Reserves</option>
          </Select>

          {batchFilter ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-mono text-slate-700">
              <span>Filtered to Batch ID: {batchFilter}</span>
              <button
                type="button"
                onClick={() => {
                  setBatchFilter('');
                  setSearchParams({});
                  setPage(1);
                }}
                className="text-slate-400 hover:text-rose-600 font-bold ml-1"
              >
                &times;
              </button>
            </div>
          ) : null}
        </div>

        <span className="text-xs text-slate-400 font-mono">
          Operational Indian Standard Time (IST)
        </span>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Timestamp (IST)</th>
                <th className="py-3 px-4">Movement Type</th>
                <th className="py-3 px-4">Variant SKU & Garment</th>
                <th className="py-3 px-4">Batch Lineage #</th>
                <th className="py-3 px-4">Delta</th>
                <th className="py-3 px-4">Stock Before &rarr; After</th>
                <th className="py-3 px-4">Audit Reference / Note</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-20 rounded-full" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-36" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-12" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-32" /></td>
                  </tr>
                ))
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <History className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No stock movement events recorded.</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Stock movement events appear automatically as batches are received, adjusted, or allocated to orders.
                    </p>
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const isPositive = m.qtyChange > 0 || m.qty > 0;
                  const delta = m.qtyChange ?? m.qty ?? 0;

                  return (
                    <tr key={m._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {m.createdAt
                          ? new Date(m.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>

                      <td className="py-3 px-4">
                        {renderTypeBadge(m.type)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="font-mono font-bold text-[#001244] block">
                            {m.variant?.sku || m.variantSku || '—'}
                          </span>
                          <span className="text-[10px] text-slate-400 block truncate max-w-xs">
                            {m.product?.name || m.productName || 'Garment'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-700">
                        {m.batch?.batchNo || m.batchNo || '—'}
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-sm">
                        <span className={isPositive ? 'text-emerald-700' : 'text-rose-600'}>
                          {isPositive ? `+${delta}` : delta}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono text-xs">
                        <span className="text-slate-400">{m.prevStock ?? '—'}</span>
                        <span className="text-slate-400 mx-1.5">&rarr;</span>
                        <span className="font-bold text-[#001244]">{m.newStock ?? '—'}</span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          {m.referenceId || m.order ? (
                            <span className="font-mono text-[11px] text-indigo-700 block font-medium">
                              Ref: {m.referenceId || m.order?._id || m.order}
                            </span>
                          ) : null}
                          <span className="text-slate-600 text-[11px] block truncate max-w-xs italic">
                            {m.note || m.reason || '—'}
                          </span>
                        </div>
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
              {movements.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> events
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

export default MovementLedgerPage;
