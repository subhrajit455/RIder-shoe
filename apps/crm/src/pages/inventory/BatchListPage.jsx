import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventory.service';
import { productService } from '../../services/product.service';
import {
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Eye,
  AlertTriangle,
  Download,
  Building2,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { BATCH_STATUS } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function BatchListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');
  const canWrite = isSuperAdmin || hasPermission('inventory.write');

  // Filters & State
  const [batches, setBatches] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Product selection list for filter
  const [products, setProducts] = useState([]);

  // Load products for dropdown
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

  // Fetch batches
  const fetchBatches = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (productFilter) params.product = productFilter;

      const res = await inventoryService.listBatches(params);
      const items = extractList(res);
      setBatches(items);
      setTotal(res?.meta?.total ?? (Array.isArray(res) ? res.length : items.length));
    } catch (err) {
      addToast({
        title: 'Failed to load batches',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, statusFilter, productFilter, addToast]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleDownloadTemplate = async () => {
    try {
      addToast({
        title: 'Downloading Template',
        message: 'Preparing inventory receipt spreadsheet template...',
        type: 'info',
      });
      const blob = await inventoryService.downloadReceiveTemplate();
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'younora_stock_receive_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      addToast({
        title: 'Download Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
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

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              FIFO Batch Lineage & Stock
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Batches
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Strict batch-tracked inventory accounting. Order fulfillments allocate stock strictly FIFO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244] shadow-xs"
          >
            <Download className="h-4 w-4 mr-1.5 text-slate-400" />
            Template
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/adjustments')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244] shadow-xs"
          >
            <SlidersHorizontal className="h-4 w-4 mr-1.5 text-slate-400" />
            Stock Adjustments
          </Button>

          {canWrite ? (
            <Button
              size="sm"
              onClick={() => navigate('/inventory/receive')}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Receive Stock
            </Button>
          ) : null}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Input
              placeholder="Search by batch # or supplier ref..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchParams({ search: e.target.value });
                setPage(1);
              }}
              className="pl-9 bg-slate-50/70 border-slate-200 text-[#001244] placeholder:text-slate-400 focus:bg-white focus:border-[#D4AF37]"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <Select
            value={productFilter}
            placeholder={null}
            onChange={(e) => {
              setProductFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white focus:border-[#D4AF37]"
          >
            <option value="">All Garments</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            placeholder={null}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white focus:border-[#D4AF37]"
          >
            <option value="">All Statuses</option>
            <option value={BATCH_STATUS.ACTIVE}>Active</option>
            <option value={BATCH_STATUS.EXHAUSTED}>Exhausted</option>
            <option value={BATCH_STATUS.QUARANTINED}>Quarantined</option>
          </Select>
        </div>
      </div>

      {/* Lineage Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Batch Lineage #</th>
                <th className="py-3 px-4">Couture Garment</th>
                <th className="py-3 px-4">Supplier & Ref</th>
                <th className="py-3 px-4">Received Date (IST)</th>
                <th className="py-3 px-4">Available / Received</th>
                {canViewCost ? <th className="py-3 px-4">Cost / Unit (₹)</th> : null}
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-28" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                    {canViewCost ? <td className="py-4 px-4"><Skeleton className="h-4 w-20" /></td> : null}
                    <td className="py-4 px-4"><Skeleton className="h-5 w-16 rounded-full" /></td>
                    <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-12 ml-auto" /></td>
                  </tr>
                ))
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={canViewCost ? 8 : 7} className="py-16 px-4 text-center text-slate-500">
                    <Layers className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-base font-serif font-bold text-[#001244]">No inventory batches found</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Receive your first stock batch into inventory to enable FIFO order allocations.
                    </p>
                    {canWrite ? (
                      <Button
                        size="sm"
                        onClick={() => navigate('/inventory/receive')}
                        className="mt-4 bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Receive First Stock
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ) : (
                batches.map((batch) => {
                  const received = batch.unitsReceived || batch.totalQtyReceived || 0;
                  const available = batch.unitsAvailable ?? batch.totalQtyAvailable ?? 0;
                  const percentAvailable = received > 0 ? Math.round((available / received) * 100) : 0;

                  return (
                    <tr
                      key={batch._id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => {
                        const sel = window.getSelection();
                        if (sel && sel.toString().trim().length > 0) return;
                        navigate(`/inventory/batches/${batch._id}`);
                      }}
                    >
                      {/* Batch # */}
                      <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                        <div className="flex items-center gap-1.5">
                          <Layers className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
                          <span
                            onClick={(e) => e.stopPropagation()}
                            className="select-all cursor-text"
                            title="Batch number (select text)"
                          >
                            {batch.batchNo}
                          </span>
                        </div>
                      </td>

                      {/* Product */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="font-serif font-bold text-slate-800 block truncate max-w-xs">
                            {batch.product?.name || '—'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono block">
                            SKU Root: {batch.product?.slug || '—'}
                          </span>
                        </div>
                      </td>

                      {/* Supplier */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="text-slate-700 font-medium block">
                            {batch.supplier?.name || 'Direct Procurement'}
                          </span>
                          {batch.supplier?.ref ? (
                            <span className="text-[10px] text-slate-400 font-mono block">
                              Ref: {batch.supplier.ref}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Received Date (IST) */}
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {batch.receivedOn
                          ? new Date(batch.receivedOn).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>

                      {/* Stock Ratio */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className={`font-bold ${available === 0 ? 'text-slate-400' : 'text-emerald-700'}`}>
                              {available}
                            </span>
                            <span className="text-slate-400">/</span>
                            <span className="text-slate-600 font-medium">{received}</span>
                            <span className="text-[10px] text-slate-400 font-sans">({percentAvailable}%)</span>
                          </div>
                          {/* Mini Progress Bar */}
                          <div className="h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                available === 0
                                  ? 'bg-slate-300'
                                  : available < 5
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, percentAvailable))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Cost per unit (Guarded by Permission) */}
                      {canViewCost ? (
                        <td className="py-3 px-4 font-mono text-amber-700 font-medium">
                          {typeof batch.costPerUnit === 'number' ? (
                            formatPaise(batch.costPerUnit)
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      ) : null}

                      {/* Status */}
                      <td className="py-3 px-4">
                        {renderStatusBadge(batch.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="View Batch Lineage"
                          onClick={() => navigate(`/inventory/batches/${batch._id}`)}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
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
              {batches.length === 0 ? 0 : (page - 1) * limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#001244]">
              {Math.min(page * limit, total)}
            </span>{' '}
            of <span className="font-semibold text-[#001244]">{total}</span> batches
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={limit}
              placeholder={null}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 py-1 px-2.5 text-xs bg-white border border-slate-200 text-slate-700 rounded-md focus:border-[#D4AF37]"
            >
              <option value={10}>10 per page</option>
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
            </Select>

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

export default BatchListPage;

