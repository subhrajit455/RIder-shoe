import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Badge,
  Skeleton,
  formatPaise,
} from '@younora/shared-ui';
import { returnService } from '../../services/return.service';
import {
  ArrowLeft,
  RotateCcw,
  PackageCheck,
  CreditCard,
  FileText,
  Layers,
  ShoppingBag,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';

export function ReturnDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['manualReturn', id],
    queryFn: () => returnService.getReturn(id),
    enabled: Boolean(id),
  });

  const ret = data?.data || data;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!ret || !ret.returnNo) {
    return (
      <div className="py-16 text-center">
        <h2 className="text-xl font-serif font-bold text-[#001244]">Return Record Not Found</h2>
        <Button onClick={() => navigate('/returns')} className="mt-4 bg-[#001244] text-white">
          Back to Returns Register
        </Button>
      </div>
    );
  }

  const items = Array.isArray(ret.items) ? ret.items : [];
  const refund = ret.refund || {};
  const isResellerReversed = ret.resellerReversal?.isResellerOrder;

  return (
    <div className="space-y-6 pb-16 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/returns')}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide font-mono">
                {ret.returnNo}
              </h1>
              <Badge variant="success" size="sm">
                LOGGED
              </Badge>
              {isResellerReversed ? (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                  Reseller Margin Reversed
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Logged on {ret.createdAt ? new Date(ret.createdAt).toLocaleString('en-IN') : '—'} &bull; Created by staff
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/orders/${ret.orderNo || ret.order?.orderNo}`)}
            className="flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" /> View Linked Order
          </Button>
        </div>
      </div>

      {/* 2 Context Cards: Refund Ledger + Restock Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Refund Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <CreditCard className="h-4 w-4 text-[#D4AF37]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
              Refund Settlement Particulars
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Refund Amount (Rule 7):</span>
              <span className="font-mono font-bold text-base text-[#001244]">
                {formatPaise(refund.amount || 0)}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Disbursement Mode:</span>
              <span className="font-semibold text-slate-800 font-mono">
                {refund.mode || 'BANK'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Transaction Reference:</span>
              <span className="font-mono text-slate-700 font-bold">
                {refund.reference || 'Auto-Settled'}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <span className="text-slate-500">Accounting Settlement:</span>
              <span className="font-bold text-emerald-700">COMPLETED</span>
            </div>
          </div>
        </div>

        {/* Linked Order & Restock Disposition */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Layers className="h-4 w-4 text-[#D4AF37]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
              Inventory & FIFO Restocking Audit
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Original Order:</span>
              <span className="font-mono font-bold text-[#001244]">
                {ret.orderNo || ret.order?.orderNo}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Total Returned Items:</span>
              <span className="font-semibold text-slate-800">
                {items.reduce((s, i) => s + (i.qty || 1), 0)} Unit(s)
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Batch Restock Status:</span>
              <span className="font-semibold text-emerald-700 flex items-center gap-1">
                <PackageCheck className="w-3.5 h-3.5" /> Synchronized with FIFO batches
              </span>
            </div>

            {ret.notes ? (
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 italic">
                Notes: "{ret.notes}"
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Returned Garments Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-serif font-bold text-base text-[#001244]">
            Returned Garment Line Items
          </h2>
          <p className="text-xs text-slate-500">
            Line-by-line inspection status, return reason, and inventory lot lineage.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Garment</th>
                <th className="py-3 px-4">Allocated Batch #</th>
                <th className="py-3 px-4">Item Condition</th>
                <th className="py-3 px-4">Return Reason</th>
                <th className="py-3 px-4">Qty</th>
                <th className="py-3 px-4">Unit Refund</th>
                <th className="py-3 px-4 text-right">Restock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <span className="font-semibold text-slate-800 block">
                      {item.name || 'Garment Piece'}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      SKU: {item.sku}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-mono font-bold text-[#001244] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {item.batchNo || '—'}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <Badge
                      variant={
                        item.condition === 'NEW_UNOPENED'
                          ? 'success'
                          : item.condition === 'LIKE_NEW'
                          ? 'info'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {item.condition}
                    </Badge>
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-800 block">{item.reason}</span>
                    {item.reasonDetails && (
                      <span className="text-[11px] text-slate-400 italic block">{item.reasonDetails}</span>
                    )}
                  </td>

                  <td className="py-3 px-4 font-mono font-bold text-slate-800">
                    {item.qty || 1}
                  </td>

                  <td className="py-3 px-4 font-mono font-medium text-slate-800">
                    {formatPaise(item.itemRefundAmount || item.itemPrice || 0)}
                  </td>

                  <td className="py-3 px-4 text-right">
                    {item.restocked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <PackageCheck className="w-3 h-3" /> Restocked
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        QC Quarantine
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ReturnDetailPage;

