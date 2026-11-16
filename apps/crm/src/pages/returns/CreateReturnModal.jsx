import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  Button,
  Input,
  Select,
  useToast,
  formatPaise,
  rupeesToPaise,
} from '@younora/shared-ui';
import { orderService } from '../../services/order.service';
import { returnService } from '../../services/return.service';
import {
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
} from '@younora/shared-constants';
import { Search, RotateCcw, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';

export function CreateReturnModal({
  isOpen,
  onClose,
  onSuccess,
  preselectedOrder = null,
}) {
  const { addToast } = useToast();

  const [orderQuery, setOrderQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(preselectedOrder);
  const [isSearchingOrder, setIsSearchingOrder] = useState(false);

  // Return Items Selection State: map of variantId -> { selected, qty, condition, reason, reasonDetails }
  const [selectedItems, setSelectedItems] = useState({});

  // Refund State
  const [refundMode, setRefundMode] = useState(RETURN_REFUND_MODE.BANK);
  const [refundAmountRs, setRefundAmountRs] = useState('');
  const [refundReference, setRefundReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (preselectedOrder) {
      setSelectedOrder(preselectedOrder);
      initializeItems(preselectedOrder);
    }
  }, [preselectedOrder]);

  const initializeItems = (ord) => {
    const map = {};
    (ord?.items || []).forEach((it, idx) => {
      const vId = String(it.variant?._id || it.variant || it.sku || it._id || `item-${idx}`);
      map[vId] = {
        selected: false,
        qty: 1,
        maxQty: it.qty || 1,
        unitPrice: it.sellingPrice || it.unitPrice || 0,
        condition: CONDITION.RESELLABLE || 'RESELLABLE',
        reason: RETURN_REASONS.WRONG_SIZE || 'WRONG_SIZE',
        reasonDetails: '',
        restock: true, // Default: restock into FIFO batch
        name: it.title || it.name || it.productName || 'Garment',
        sku: it.sku,
        batchNo: it.batchNo || '—',
        size: it.size,
        color: typeof it.color === 'object' ? it.color?.name : it.color,
      };
    });
    setSelectedItems(map);
  };

  const handleSearchOrder = async (e) => {
    e?.preventDefault();
    if (!orderQuery.trim()) return;

    setIsSearchingOrder(true);
    try {
      const res = await orderService.getOrder(orderQuery.trim().toUpperCase());
      const ord = res?.data || res;
      if (!ord || !ord.orderNo) {
        throw new Error('Order not found');
      }
      setSelectedOrder(ord);
      initializeItems(ord);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Order Search Failed',
        message: err.response?.data?.message || err.message || 'Could not find order',
      });
    } finally {
      setIsSearchingOrder(false);
    }
  };

  const handleToggleItem = (vId) => {
    setSelectedItems((prev) => {
      const current = prev[vId];
      if (!current) return prev;
      return {
        ...prev,
        [vId]: { ...current, selected: !current.selected },
      };
    });
  };

  const handleUpdateItemField = (vId, field, value) => {
    setSelectedItems((prev) => {
      const current = prev[vId];
      if (!current) return prev;
      return {
        ...prev,
        [vId]: { ...current, [field]: value },
      };
    });
  };

  // Compute recommended refund amount based on selected items
  const computedRefundPaise = useMemo(() => {
    let sum = 0;
    Object.values(selectedItems).forEach((it) => {
      if (it.selected) {
        sum += (it.unitPrice || 0) * (it.qty || 1);
      }
    });
    return sum;
  }, [selectedItems]);

  useEffect(() => {
    if (computedRefundPaise > 0) {
      setRefundAmountRs(String(computedRefundPaise / 100));
    }
  }, [computedRefundPaise]);

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!selectedOrder) {
      addToast({ type: 'warning', title: 'Order Required', message: 'Please select an order to return.' });
      return;
    }

    const itemsToReturn = Object.entries(selectedItems)
      .filter(([_, it]) => it.selected)
      .map(([vId, it]) => ({
        variantId: vId,
        sku: it.sku,
        qty: Number(it.qty),
        condition: it.condition,
        reason: it.reason,
        reasonDetails: it.reasonDetails?.trim() || undefined,
        restock: it.restock !== false,
      }));

    if (itemsToReturn.length === 0) {
      addToast({ type: 'warning', title: 'No Items Selected', message: 'Select at least one garment line item to return.' });
      return;
    }

    if (
      (refundMode === RETURN_REFUND_MODE.UPI || refundMode === RETURN_REFUND_MODE.BANK) &&
      computedRefundPaise > 0 &&
      !refundReference.trim()
    ) {
      addToast({
        type: 'warning',
        title: 'Transaction Reference Required',
        message: 'Bank / UPI refunds require a settlement transaction reference (UTR ID).',
      });
      return;
    }

    const payload = {
      orderId: selectedOrder._id || selectedOrder.id || selectedOrder.orderNo,
      orderNo: selectedOrder.orderNo,
      items: itemsToReturn,
      restock: itemsToReturn.some((it) => it.restock !== false),
      refund: {
        mode: refundMode || RETURN_REFUND_MODE.NONE,
        amount: refundAmountRs ? rupeesToPaise(refundAmountRs) : computedRefundPaise,
        reference: refundReference.trim() || undefined,
      },
      notes: notes.trim() || undefined,
      callNotes: notes.trim() || undefined,
    };

    setIsSubmitting(true);
    try {
      const res = await returnService.createReturn(payload);
      addToast({
        type: 'success',
        title: 'Manual Return Processed',
        message: `Return ${res.data?.returnNo || ''} registered successfully.`,
      });
      onSuccess?.(res.data);
      onClose();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Return Creation Failed',
        message: err.response?.data?.message || err.message || 'Could not process return',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Initiate Manual Couture Return"
      description="Record returned luxury garments, process refund dispatches, and trigger FIFO batch restocking."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmitReturn} className="space-y-6">
        {/* Order Selector (if not preselected) */}
        {!preselectedOrder && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#001244] uppercase">
              Target Order Number *
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. YNR-2611-00001"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value.toUpperCase())}
                className="font-mono uppercase"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleSearchOrder}
                disabled={isSearchingOrder || !orderQuery.trim()}
                className="shrink-0 flex items-center gap-1.5"
              >
                <Search className="w-4 h-4" /> Search
              </Button>
            </div>
          </div>
        )}

        {selectedOrder && (
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="text-[#64748B]">Order: </span>
              <strong className="font-mono text-[#001244]">{selectedOrder.orderNo}</strong>
              <span className="mx-2 text-slate-300">|</span>
              <span className="text-[#64748B]">Customer: </span>
              <strong>{selectedOrder.customer?.name || selectedOrder.shippingAddress?.fullName || 'Customer'}</strong>
            </div>
            <div>
              <span className="text-[#64748B]">Paid: </span>
              <strong className="font-mono text-[#001244]">{formatPaise(selectedOrder.pricing?.grandTotal || selectedOrder.totalAmount || 0)}</strong>
            </div>
          </div>
        )}

        {/* Returned Items Matrix */}
        {selectedOrder && (
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[#001244] uppercase">
              Select Garment Items to Return *
            </label>
            <div className="border border-[#E2E8F0] rounded-xl overflow-hidden divide-y divide-[#F1F5F9] max-h-72 overflow-y-auto">
              {Object.entries(selectedItems).map(([vId, item]) => (
                <div
                  key={vId}
                  className={`p-3 text-xs transition-colors ${
                    item.selected ? 'bg-amber-50/40' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => handleToggleItem(vId)}
                      className="mt-1 w-4 h-4 rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                    />

                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">{item.name}</span>
                        <span className="font-mono font-bold text-[#001244]">
                          {formatPaise(item.unitPrice)}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] flex items-center gap-2">
                        <span>SKU: <code className="text-[#0F172A]">{item.sku}</code></span>
                        <span>&bull;</span>
                        <span>Size: {item.size}</span>
                        <span>&bull;</span>
                        <span>Color: {item.color}</span>
                        <span>&bull;</span>
                        <span>FIFO Batch: <code className="text-[#001244] font-bold">{item.batchNo}</code></span>
                      </div>

                      {item.selected && (
                        <div className="pt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-slate-200/60 mt-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-0.5">
                              Return Qty
                            </label>
                            <Input
                              type="number"
                              min={1}
                              max={item.maxQty}
                              value={item.qty}
                              onChange={(e) =>
                                handleUpdateItemField(
                                  vId,
                                  'qty',
                                  Math.min(item.maxQty, Math.max(1, parseInt(e.target.value, 10) || 1))
                                )
                              }
                              className="h-8 text-xs font-mono font-bold"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-0.5">
                              Condition
                            </label>
                            <Select
                              value={item.condition}
                              onChange={(e) => handleUpdateItemField(vId, 'condition', e.target.value)}
                              className="h-8 text-xs"
                            >
                              <option value="RESELLABLE">Resellable / Unworn (Restock)</option>
                              <option value="DAMAGED">Damaged / Defective (QC Quarantine)</option>
                            </Select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-0.5">
                              Reason
                            </label>
                            <Select
                              value={item.reason}
                              onChange={(e) => handleUpdateItemField(vId, 'reason', e.target.value)}
                              className="h-8 text-xs"
                            >
                              <option value="WRONG_SIZE">Size Misfit</option>
                              <option value="DEFECTIVE">Manufacturing Defect</option>
                              <option value="DAMAGED">Transit Damage</option>
                              <option value="WRONG_ITEM">Wrong Item Shipped</option>
                              <option value="NOT_AS_DESCRIBED">Color / Description Mismatch</option>
                              <option value="OTHER">Other Reason</option>
                            </Select>
                          </div>

                          <div className="sm:col-span-3 pt-1">
                            <label className="flex items-center gap-2 text-[11px] font-semibold text-emerald-800 cursor-pointer select-none bg-emerald-50/70 border border-emerald-200/60 rounded px-2.5 py-1.5">
                              <input
                                type="checkbox"
                                checked={item.restock !== false}
                                onChange={(e) =>
                                  handleUpdateItemField(vId, 'restock', e.target.checked)
                                }
                                className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>Restock into FIFO batch inventory ({item.batchNo})</span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Refund Configuration & Method */}
        {selectedOrder && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-[#001244] uppercase flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" /> Refund Settlement & Reference
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Refund Method *</label>
                <Select
                  value={refundMode}
                  onChange={(e) => setRefundMode(e.target.value)}
                  className="w-full text-xs"
                >
                  <option value={RETURN_REFUND_MODE.BANK}>Bank NEFT / IMPS</option>
                  <option value={RETURN_REFUND_MODE.UPI}>UPI Instant Transfer</option>
                  <option value={RETURN_REFUND_MODE.RAZORPAY}>Original Payment (Razorpay Refund)</option>
                  <option value={RETURN_REFUND_MODE.NONE}>Store Credit / Exchange (No Direct Cash Refund)</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Refund Amount (₹) *</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={refundAmountRs}
                  onChange={(e) => setRefundAmountRs(e.target.value)}
                  className="font-mono font-bold text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Transaction Reference / UTR ID {refundMode === RETURN_REFUND_MODE.UPI || refundMode === RETURN_REFUND_MODE.BANK ? '*' : '(Optional)'}
                </label>
                <Input
                  placeholder="e.g. UTR-20261113-098234 or UPI-TXN-981248"
                  value={refundReference}
                  onChange={(e) => setRefundReference(e.target.value.toUpperCase())}
                  className="font-mono uppercase text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Call Notes / Patron Reason</label>
                <textarea
                  rows={2}
                  placeholder="Customer called requesting size exchange / return, unworn with original atelier tags..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs p-2.5 rounded border border-slate-300 outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {/* Restock & Accounting Notice */}
            <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Items marked as <strong>NEW_UNOPENED</strong> or <strong>LIKE_NEW</strong> will be restored to their original FIFO Batch inventory automatically. Items marked as <strong>DAMAGED</strong> or <strong>DEFECTIVE</strong> will be flagged for QC quarantine without restocking.
              </p>
            </div>
          </div>
        )}

        {/* Modal Footer Controls - Sticky at bottom */}
        <div className="sticky -bottom-4 sm:-bottom-6 bg-white/95 backdrop-blur-xs pt-3 pb-1 sm:pt-4 border-t border-slate-200 mt-4 flex items-center justify-end gap-2.5 z-20">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || !selectedOrder}
            isLoading={isSubmitting}
            className="bg-[#001244] text-white flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" /> Process Return
          </Button>
        </div>
      </form>
    </Modal>
  );
}

