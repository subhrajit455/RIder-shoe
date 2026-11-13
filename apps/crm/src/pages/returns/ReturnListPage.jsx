import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Skeleton,
  formatPaise,
} from '@younora/shared-ui';
import { returnService } from '../../services/return.service';
import { CreateReturnModal } from './CreateReturnModal';
import {
  RotateCcw,
  Search,
  Plus,
  ArrowRight,
  PackageCheck,
  AlertTriangle,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';

export function ReturnListPage() {
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [refundMode, setRefundMode] = useState('');
  const [condition, setCondition] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['manualReturns', { page, search, refundMode, condition }],
    queryFn: () =>
      returnService.listReturns({
        page,
        limit: 20,
        search: search.trim() || undefined,
        refundMode: refundMode || undefined,
        condition: condition || undefined,
      }),
  });

  const returns = Array.isArray(data?.data) ? data.data : data?.data?.items || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: returns.length };

  // Calculate quick summary metrics
  const totalRefundedPaise = returns.reduce((acc, r) => acc + (r.refund?.amount || 0), 0);
  const restockedUnitsCount = returns.reduce((acc, r) => {
    const units = (r.items || []).filter((i) => i.restocked).reduce((sum, i) => sum + (i.qty || 0), 0);
    return acc + units;
  }, 0);

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
            Manual Returns & Restocking Register
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit patron garment returns, process manual refund settlements, and maintain FIFO batch lineage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-[#001244] text-white flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Process Return
          </Button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Total Returns Logged
          </span>
          <span className="text-xl font-serif font-bold text-[#001244] mt-1 block">
            {meta.total || returns.length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Restocked Units (FIFO)
          </span>
          <span className="text-xl font-serif font-bold text-emerald-700 mt-1 block">
            {restockedUnitsCount} Units
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Refunds Dispatched
          </span>
          <span className="text-xl font-serif font-bold text-[#001244] mt-1 block">
            {formatPaise(totalRefundedPaise)}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Accounting Status
          </span>
          <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 mt-2 inline-block">
            Ledger Synchronized
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Return #, Order #, Reference..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-sm border border-slate-300 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <Select
            value={refundMode}
            onChange={(e) => {
              setRefundMode(e.target.value);
              setPage(1);
            }}
            className="w-40 text-xs"
          >
            <option value="">All Refund Modes</option>
            <option value="BANK">Bank Transfer</option>
            <option value="UPI">UPI Instant</option>
            <option value="STORE_CREDIT">Store Credit</option>
            <option value="CASH">Cash</option>
          </Select>

          <Select
            value={condition}
            onChange={(e) => {
              setCondition(e.target.value);
              setPage(1);
            }}
            className="w-44 text-xs"
          >
            <option value="">All Item Conditions</option>
            <option value="NEW_UNOPENED">New / Unopened</option>
            <option value="LIKE_NEW">Like New</option>
            <option value="DAMAGED">Damaged</option>
            <option value="DEFECTIVE">Defective</option>
          </Select>
        </div>
      </div>

      {/* Returns Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : returns.length === 0 ? (
          <div className="text-center py-16">
            <RotateCcw className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#001244]">No manual returns recorded</p>
            <p className="text-xs text-slate-400 mt-1">
              Process customer garment returns through the order detail or return register.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                <tr>
                  <th className="py-3 px-4">Return Number</th>
                  <th className="py-3 px-4">Linked Order</th>
                  <th className="py-3 px-4">Returned Items</th>
                  <th className="py-3 px-4">Item Condition</th>
                  <th className="py-3 px-4">Refund Settlement</th>
                  <th className="py-3 px-4">Restocked Status</th>
                  <th className="py-3 px-4">Created On</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returns.map((ret) => {
                  const itemsCount = (ret.items || []).reduce((sum, i) => sum + (i.qty || 1), 0);
                  const isRestocked = (ret.items || []).some((i) => i.restocked);

                  return (
                    <tr
                      key={ret._id}
                      onClick={() => navigate(`/returns/${ret._id}`)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                        {ret.returnNo}
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-800">
                          {ret.orderNo || ret.order?.orderNo}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800 block">
                          {itemsCount} Garment Unit(s)
                        </span>
                        <span className="text-[11px] text-slate-400 truncate max-w-xs block">
                          {ret.items?.[0]?.name || 'Luxury piece'}
                          {ret.items?.length > 1 ? ` + ${ret.items.length - 1} more` : ''}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            ret.items?.[0]?.condition === 'NEW_UNOPENED'
                              ? 'success'
                              : ret.items?.[0]?.condition === 'LIKE_NEW'
                              ? 'info'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {ret.items?.[0]?.condition || 'INSPECTED'}
                        </Badge>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-[#001244] block">
                          {formatPaise(ret.refund?.amount || 0)}
                        </span>
                        <span className="text-[11px] text-slate-400 block font-mono">
                          {ret.refund?.mode} {ret.refund?.reference ? `(${ret.refund.reference})` : ''}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {isRestocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <PackageCheck className="w-3 h-3" /> Restocked FIFO
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">No restock (QC flag)</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {ret.createdAt ? new Date(ret.createdAt).toLocaleDateString('en-IN') : '—'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <span className="text-slate-400 group-hover:text-[#001244] inline-flex items-center gap-1 font-semibold text-[11px]">
                          View <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {meta.totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} returns)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Manual Return Drawer/Modal */}
      {isCreateModalOpen && (
        <CreateReturnModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}

export default ReturnListPage;

