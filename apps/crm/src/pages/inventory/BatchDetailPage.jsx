import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Badge,
  Modal,
  Select,
  Input,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventory.service';
import {
  Layers,
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  Copy,
  Check,
  SlidersHorizontal,
  Plus,
  AlertTriangle,
  History,
} from 'lucide-react';
import { BATCH_STATUS } from '@younora/shared-constants';

export function BatchDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canViewCost = isSuperAdmin || hasPermission('inventory.view-cost');
  const canWrite = isSuperAdmin || hasPermission('inventory.write');

  const [batch, setBatch] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Status Change Modal
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [statusNotes, setStatusNotes] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchBatch = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await inventoryService.getBatch(id);
      const data = res?.data || res;
      setBatch(data);
      if (data?.status) setNewStatus(data.status);
    } catch (err) {
      addToast({
        title: 'Failed to load batch',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => {
    fetchBatch();
  }, [fetchBatch]);

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!newStatus) return;
    setIsUpdatingStatus(true);
    try {
      await inventoryService.updateBatchStatus(id, {
        status: newStatus,
        notes: statusNotes.trim() || undefined,
      });
      addToast({
        title: 'Status Updated',
        message: `Batch status changed to ${newStatus}.`,
        type: 'success',
      });
      setIsStatusModalOpen(false);
      fetchBatch();
    } catch (err) {
      addToast({
        title: 'Status Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsUpdatingStatus(false);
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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="py-16 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-xl font-serif font-bold text-[#001244]">Batch Not Found</h2>
        <p className="text-xs text-slate-500 mt-1">
          The requested inventory batch could not be found or was removed.
        </p>
        <Button
          onClick={() => navigate('/inventory/batches')}
          className="mt-4 bg-[#001244] text-white"
        >
          Return to Batch Lineage
        </Button>
      </div>
    );
  }

  const totalReceived = batch.unitsReceived || batch.totalQtyReceived || 0;
  const totalAvailable = batch.unitsAvailable ?? batch.totalQtyAvailable ?? 0;
  const totalAllocated = batch.unitsAllocated ?? batch.totalQtyAllocated ?? 0;
  const totalDamaged = batch.unitsDamaged ?? 0;
  const items = batch.items || [];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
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
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide font-mono">
                {batch.batchNo}
              </h1>
              <button
                type="button"
                onClick={() => copyToClipboard(batch.batchNo)}
                className="text-slate-400 hover:text-[#001244] p-1 rounded"
                title="Copy Batch Number"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>
              {renderStatusBadge(batch.status)}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Strict FIFO inventory accounting lineage &bull; Received on {batch.receivedOn ? new Date(batch.receivedOn).toLocaleDateString('en-IN') : '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/inventory/movements?batch=${batch._id}`)}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4 mr-1.5 text-slate-400" />
            Movement Ledger
          </Button>

          {canWrite ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsStatusModalOpen(true)}
                className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Change Status
              </Button>

              <Button
                size="sm"
                onClick={() => navigate(`/inventory/adjustments?batch=${batch._id}`)}
                className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
              >
                <SlidersHorizontal className="h-4 w-4 mr-1.5" />
                Adjust Stock
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Batch Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Linked Garment Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244] block border-b border-slate-100 pb-2">
            Curated Couture Garment
          </span>

          <div className="flex items-start gap-4">
            {batch.product?.colors?.[0]?.images?.[0]?.url ? (
              <img
                src={batch.product.colors[0].images[0].url}
                alt={batch.product.name}
                className="h-20 w-16 object-cover rounded-lg border border-slate-200 shrink-0"
              />
            ) : (
              <div className="h-20 w-16 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-center shrink-0">
                <Layers className="h-6 w-6 text-slate-400" />
              </div>
            )}

            <div className="space-y-1 overflow-hidden">
              <h3 className="font-serif font-bold text-base text-[#001244] leading-snug">
                {batch.product?.name || 'Garment'}
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Category: <strong className="text-slate-700">{batch.product?.category?.name || '—'}</strong>
              </p>
              <p className="text-xs text-slate-500 font-mono">
                Audience: <strong className="text-[#B27D31] uppercase">{batch.product?.audience?.name || '—'}</strong>
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/catalog/products/${batch.product?._id}/edit`)}
            className="w-full text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5 mr-1 text-slate-400" />
            Open Garment Matrix
          </Button>
        </div>

        {/* Supplier & Receipt Info */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244] block border-b border-slate-100 pb-2">
            Procurement & Provenance
          </span>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                Supplier Name:
              </span>
              <span className="font-semibold text-slate-800">
                {batch.supplier?.name || 'Direct In-House Procurement'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Invoice / Challan Ref:</span>
              <span className="font-mono text-slate-800 font-medium">
                {batch.supplier?.ref || '—'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Receipt Date (IST):
              </span>
              <span className="font-mono text-slate-800">
                {batch.receivedOn ? new Date(batch.receivedOn).toLocaleDateString('en-IN') : '—'}
              </span>
            </div>

            {canViewCost && typeof batch.costPerUnit === 'number' ? (
              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <span className="text-slate-500 font-semibold">Cost Price / Unit:</span>
                <span className="font-mono font-bold text-amber-700 text-sm">
                  {formatPaise(batch.costPerUnit)}
                </span>
              </div>
            ) : null}

            {batch.notes ? (
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-400 text-[10px] uppercase font-semibold block">Quality & Lineage Notes:</span>
                <p className="text-slate-600 text-xs italic mt-0.5">{batch.notes}</p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Aggregate Stock KPI */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244] block border-b border-slate-100 pb-2">
            FIFO Stock Accounting
          </span>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Received</span>
              <span className="text-2xl font-serif font-bold text-[#001244]">{totalReceived}</span>
            </div>

            <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-100">
              <span className="text-[10px] text-emerald-800 uppercase tracking-wider block font-semibold">Available</span>
              <span className="text-2xl font-serif font-bold text-emerald-800">{totalAvailable}</span>
            </div>

            <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-100">
              <span className="text-[10px] text-indigo-800 uppercase tracking-wider block font-semibold">Allocated</span>
              <span className="text-2xl font-serif font-bold text-indigo-800">{totalAllocated}</span>
            </div>

            <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-100">
              <span className="text-[10px] text-amber-800 uppercase tracking-wider block font-semibold">Damaged/Adj</span>
              <span className="text-2xl font-serif font-bold text-amber-800">{totalDamaged}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Variant FIFO Units Breakdown Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-base text-[#001244]">
              Variant Breakdown & Units Lineage
            </h2>
            <p className="text-xs text-slate-500">
              Unit allocation across each size and color in this batch.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Variant SKU</th>
                <th className="py-3 px-4">Size & Color</th>
                <th className="py-3 px-4">Received</th>
                <th className="py-3 px-4">Allocated (Sold)</th>
                <th className="py-3 px-4">Damaged / Adj</th>
                <th className="py-3 px-4">Available</th>
                {canViewCost ? <th className="py-3 px-4">Unit Cost</th> : null}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={canViewCost ? 7 : 6} className="py-8 text-center text-slate-400">
                    No variant allocations recorded for this batch.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const v = item.variant || {};
                  const qtyReceived = item.qtyReceived || item.unitsReceived || 0;
                  const qtyAllocated = item.qtyAllocated || item.unitsAllocated || 0;
                  const qtyDamaged = item.qtyDamaged || item.unitsDamaged || 0;
                  const qtyAvailable = item.qtyAvailable ?? item.unitsAvailable ?? (qtyReceived - qtyAllocated - qtyDamaged);

                  return (
                    <tr key={item._id || idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-[#001244]">
                        {v.sku || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">{v.size || '—'}</span>
                          {v.colorName ? (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {v.colorName}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-slate-700">
                        {qtyReceived}
                      </td>
                      <td className="py-3 px-4 font-mono text-indigo-700 font-semibold">
                        {qtyAllocated}
                      </td>
                      <td className="py-3 px-4 font-mono text-amber-700 font-medium">
                        {qtyDamaged}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700 text-sm">
                        {qtyAvailable}
                      </td>
                      {canViewCost ? (
                        <td className="py-3 px-4 font-mono text-amber-700">
                          {typeof item.costPerUnit === 'number'
                            ? formatPaise(item.costPerUnit)
                            : formatPaise(batch.costPerUnit || 0)}
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Status Modal */}
      {isStatusModalOpen && (
        <Modal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          title="Update Batch Status"
          description={`Change lifecycle status of batch ${batch.batchNo}.`}
          size="md"
        >
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Lifecycle Status
              </label>
              <Select
                value={newStatus}
                placeholder={null}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full bg-slate-50 border-slate-200"
              >
                <option value={BATCH_STATUS.ACTIVE}>ACTIVE (Available for FIFO orders)</option>
                <option value={BATCH_STATUS.QUARANTINED}>QUARANTINED (Hold from orders)</option>
                <option value={BATCH_STATUS.EXHAUSTED}>EXHAUSTED (Fully depleted)</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Audit Reason / Notes
              </label>
              <Input
                placeholder="Reason for quarantine, audit hold, or status change..."
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setIsStatusModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={isUpdatingStatus}
                className="bg-[#001244] text-white hover:bg-[#001c66]"
              >
                {isUpdatingStatus ? 'Saving...' : 'Update Status'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default BatchDetailPage;

