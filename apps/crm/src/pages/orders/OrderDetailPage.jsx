import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Badge,
  Modal,
  Input,
  Select,
  Skeleton,
  useToast,
  formatPaise,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { orderService } from '../../services/order.service';
import { catalogService } from '../../services/catalog.service';
import {
  ArrowLeft,
  ShoppingBag,
  Truck,
  CreditCard,
  User,
  MapPin,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Layers,
  Copy,
  Check,
  PackageCheck,
  ExternalLink,
} from 'lucide-react';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, PERMISSIONS } from '@younora/shared-constants';

export function OrderDetailPage() {
  const { orderNo } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canWriteOrders = isSuperAdmin || hasPermission(PERMISSIONS.ORDERS_WRITE);
  const canManageShipping = isSuperAdmin || hasPermission(PERMISSIONS.SHIPPING_MANAGE);

  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Status Change Modal
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Manual AWB Modal
  const [isAwbModalOpen, setIsAwbModalOpen] = useState(false);
  const [awbCode, setAwbCode] = useState('');
  const [courierName, setCourierName] = useState('Blue Dart');
  const [advanceToShipped, setAdvanceToShipped] = useState(true);
  const [isSavingAwb, setIsSavingAwb] = useState(false);

  // Add Payment Modal & Delivery collection
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmountRupees, setPaymentAmountRupees] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [collectRemainingOnDelivery, setCollectRemainingOnDelivery] = useState(true);

  // Packing Proof Uploading
  const [isUploadingProof, setIsUploadingProof] = useState(false);

  const fetchOrder = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await orderService.getOrder(orderNo);
      setOrder(res?.data || res);
    } catch (err) {
      addToast({
        title: 'Failed to load order',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [orderNo, addToast]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!targetStatus) return;

    if (targetStatus === ORDER_STATUS.SHIPPED && !order?.shipping?.awb && !order?.awbNumber) {
      setIsStatusModalOpen(false);
      setAdvanceToShipped(true);
      setIsAwbModalOpen(true);
      return;
    }

    setIsUpdatingStatus(true);
    try {
      // If marking Delivered with unpaid balance and checkbox checked, record payment
      if (
        (targetStatus === ORDER_STATUS.DELIVERED || targetStatus === ORDER_STATUS.COMPLETED) &&
        (order?.dueAmount || 0) > 0 &&
        collectRemainingOnDelivery
      ) {
        await orderService.addOrderPayment(orderNo, {
          amount: order.dueAmount,
          mode: 'CASH',
          reference: 'COD_DELIVERY_COLLECTION',
          note: 'Remaining balance collected in cash upon delivery',
        }).catch((pErr) => {
          console.warn('Delivery cash payment recording failed:', pErr);
        });
      }

      await orderService.updateOrderStatus(orderNo, {
        status: targetStatus,
        reason: statusNote.trim() || undefined,
      });
      addToast({
        title: 'Status Updated',
        message: `Order transitioned to ${targetStatus}.`,
        type: 'success',
      });
      setIsStatusModalOpen(false);
      setStatusNote('');
      fetchOrder();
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

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const rupees = parseFloat(paymentAmountRupees);
    if (!rupees || rupees <= 0) {
      addToast({ title: 'Validation Error', message: 'Enter a valid payment amount', type: 'warning' });
      return;
    }
    const amountPaise = Math.round(rupees * 100);

    setIsSubmittingPayment(true);
    try {
      await orderService.addOrderPayment(orderNo, {
        amount: amountPaise,
        mode: paymentMode,
        reference: paymentReference.trim(),
        note: paymentNote.trim(),
      });
      addToast({
        title: 'Payment Recorded',
        message: `Recorded payment of ₹${rupees.toFixed(2)} via ${paymentMode}.`,
        type: 'success',
      });
      setIsPaymentModalOpen(false);
      setPaymentAmountRupees('');
      setPaymentReference('');
      setPaymentNote('');
      fetchOrder();
    } catch (err) {
      addToast({
        title: 'Payment Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleManualAwb = async (e) => {
    e.preventDefault();
    if (!awbCode.trim()) return;

    setIsSavingAwb(true);
    try {
      const selectedCourier = courierName.trim() || 'Blue Dart';
      await orderService.manualAwbOverride(orderNo, {
        awb: awbCode.trim(),
        courier: selectedCourier,
        courierName: selectedCourier,
      });

      if (
        advanceToShipped &&
        order.status !== ORDER_STATUS.SHIPPED &&
        order.status !== ORDER_STATUS.DELIVERED
      ) {
        await orderService.updateOrderStatus(orderNo, {
          status: ORDER_STATUS.SHIPPED,
          note: `Dispatched via ${selectedCourier} (AWB: ${awbCode.trim()})`,
        });
      }

      addToast({
        title: 'Shipping Details Updated',
        message: `AWB ${awbCode} assigned via ${selectedCourier}.`,
        type: 'success',
      });
      setIsAwbModalOpen(false);
      setAwbCode('');
      fetchOrder();
    } catch (err) {
      addToast({
        title: 'AWB Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSavingAwb(false);
    }
  };

  const handleRetryShipment = async () => {
    try {
      addToast({
        title: 'Initiating Logistics Call',
        message: 'Requesting Bigship courier dispatch...',
        type: 'info',
      });
      await orderService.retryShipment(orderNo);
      addToast({
        title: 'Shipment Created',
        message: 'Bigship shipment generation completed.',
        type: 'success',
      });
      fetchOrder();
    } catch (err) {
      addToast({
        title: 'Logistics Call Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleDownloadInvoice = async (type = 'INTERNAL') => {
    try {
      addToast({
        title: 'Generating Invoice',
        message: `Streaming ${type} PDF document...`,
        type: 'info',
      });
      const blob = await orderService.downloadInvoice(orderNo, type);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}_Invoice_${orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      addToast({
        title: 'Invoice Generation Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleUploadProof = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingProof(true);
    try {
      const uploadRes = await catalogService.uploadImage(file);
      const fileUrl = uploadRes?.data?.url || uploadRes?.url;

      if (!fileUrl) throw new Error('Image upload failed to return URL');

      await orderService.attachPackingProof(orderNo, {
        proofUrl: fileUrl,
      });

      addToast({
        title: 'Packing Proof Attached',
        message: 'Proof image recorded for fulfillment compliance.',
        type: 'success',
      });
      fetchOrder();
    } catch (err) {
      addToast({
        title: 'Upload Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsUploadingProof(false);
    }
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case ORDER_STATUS.PENDING_PAYMENT:
      case ORDER_STATUS.CONFIRMED:
        return <Badge variant="info">Pending</Badge>;
      case ORDER_STATUS.PACKED:
      case ORDER_STATUS.READY_TO_SHIP:
        return <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">Processing</Badge>;
      case ORDER_STATUS.SHIPPED:
      case ORDER_STATUS.OUT_FOR_DELIVERY:
        return <Badge variant="outline" className="text-indigo-700 border-indigo-300 bg-indigo-50">Shipped</Badge>;
      case ORDER_STATUS.DELIVERED:
      case ORDER_STATUS.COMPLETED:
        return <Badge variant="success">Delivered</Badge>;
      case ORDER_STATUS.CANCELLED:
      case ORDER_STATUS.RTO:
        return <Badge variant="danger">Cancelled</Badge>;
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

  if (!order) {
    return (
      <div className="py-16 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-xl font-serif font-bold text-[#001244]">Order Not Found</h2>
        <p className="text-xs text-slate-500 mt-1">
          No order records match identifier "{orderNo}".
        </p>
        <Button
          onClick={() => navigate('/orders')}
          className="mt-4 bg-[#001244] text-white"
        >
          Return to Orders Table
        </Button>
      </div>
    );
  }

  const isReseller = order.reselling?.isResellerOrder;
  const pricing = order.pricing || {};
  const items = order.items || [];
  const shipment = order.shipment || {};
  const payment = order.payment || {};

  return (
    <div className="space-y-6 pb-16">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/orders')}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide font-mono">
                {order.orderNo}
              </h1>
              <button
                type="button"
                onClick={() => copyToClipboard(order.orderNo)}
                className="text-slate-400 hover:text-[#001244] p-1 rounded"
                title="Copy Order Number"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>
              {renderStatusBadge(order.status)}
              {isReseller ? (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                  Reseller Order
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Placed on {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : '—'} &bull; Source: {order.source || 'STOREFRONT'}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Invoice PDF Buttons */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDownloadInvoice('INTERNAL')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 mr-1 text-slate-400" />
            Internal Invoice
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDownloadInvoice('TAX')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 mr-1 text-slate-400" />
            Tax Invoice (GST)
          </Button>

          {isReseller ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownloadInvoice('RESELLING')}
              className="bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100"
            >
              <FileText className="h-3.5 w-3.5 mr-1 text-purple-500" />
              Reseller Invoice
            </Button>
          ) : null}

          {/* Status Progression Button */}
          {canWriteOrders && order.status !== ORDER_STATUS.DELIVERED && order.status !== ORDER_STATUS.CANCELLED ? (
            <Button
              size="sm"
              onClick={() => {
                // Preselect next logical status
                if (order.status === ORDER_STATUS.CONFIRMED) setTargetStatus(ORDER_STATUS.PACKED);
                else if (order.status === ORDER_STATUS.PACKED) setTargetStatus(ORDER_STATUS.READY_TO_SHIP);
                else if (order.status === ORDER_STATUS.READY_TO_SHIP) setTargetStatus(ORDER_STATUS.SHIPPED);
                else if (order.status === ORDER_STATUS.SHIPPED) setTargetStatus(ORDER_STATUS.DELIVERED);
                else setTargetStatus(ORDER_STATUS.CONFIRMED);
                setIsStatusModalOpen(true);
              }}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
            >
              <PackageCheck className="h-3.5 w-3.5 mr-1.5" />
              Progress Status
            </Button>
          ) : null}
        </div>
      </div>

      {/* 3 Main Context Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer & Address Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <User className="h-4 w-4 text-[#D4AF37]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
              Customer & Delivery Coordinates
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="font-semibold text-slate-800 text-sm block">
                {order.customer?.name || order.guest?.name || order.shippingAddress?.fullName || 'Customer'}
              </span>
              <span className="text-slate-500 font-mono block">
                {order.customer?.email || order.guest?.email || '—'}
              </span>
              <span className="text-slate-500 font-mono block">
                {order.customer?.phone || order.guest?.phone || order.shippingAddress?.phone || '—'}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1 mb-1">
                <MapPin className="h-3 w-3" /> Shipping Address
              </span>
              <p className="text-slate-700 leading-relaxed">
                {order.shippingAddress?.addressLine1}
                {order.shippingAddress?.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ''}
                <br />
                {order.shippingAddress?.city}, {order.shippingAddress?.state} &bull;{' '}
                <strong className="font-mono">{order.shippingAddress?.postalCode}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Payment & Financial Ledger Card (Green Tree Parity Payment Box) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#D4AF37]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
                Payment Box
              </span>
            </div>
            {canWriteOrders && (order.dueAmount > 0 || order.dueAmount === undefined) ? (
              <Button
                size="xs"
                onClick={() => {
                  const currentDue = order.dueAmount ?? Math.max(0, (pricing.finalPayable || pricing.orderTotal || 0) - (order.paidAmount || 0));
                  setPaymentAmountRupees(currentDue > 0 ? (currentDue / 100).toString() : '');
                  setPaymentMode('CASH');
                  setPaymentReference('');
                  setPaymentNote('');
                  setIsPaymentModalOpen(true);
                }}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs h-7 px-2.5"
              >
                + Add Payment
              </Button>
            ) : null}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Method:</span>
              <span className="font-mono font-bold text-slate-800">
                {payment.method || order.paymentMethod || 'ONLINE'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Status:</span>
              <span className="font-mono font-bold text-emerald-700">
                {order.dueAmount === 0 || payment.status === 'PAID' ? 'Fully Paid' : (payment.status || 'Pending')}
              </span>
            </div>

            {payment.gatewayPaymentId ? (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Razorpay ID:</span>
                <span className="font-mono text-slate-600 text-[11px]">
                  {payment.gatewayPaymentId}
                </span>
              </div>
            ) : null}

            {/* Total, Paid & Due 3-Column Box */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-center font-mono my-2">
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total</span>
                <span className="font-bold text-[#001244] text-xs">
                  {formatPaise(pricing.finalPayable || pricing.orderTotal || order.totalAmount || 0)}
                </span>
              </div>
              <div className="border-x border-slate-200">
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Paid</span>
                <span className="font-bold text-emerald-700 text-xs">
                  {formatPaise(order.paidAmount || 0)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Due</span>
                <span className={`font-bold text-xs ${(order.dueAmount || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                  {formatPaise(order.dueAmount || 0)}
                </span>
              </div>
            </div>

            {/* Pricing Line-Item Breakdown */}
            <div className="pt-2 border-t border-slate-100 space-y-1 font-mono">
              <div className="flex justify-between text-slate-500">
                <span>Items Subtotal:</span>
                <span>{formatPaise(pricing.subtotal || pricing.orderTotal || 0)}</span>
              </div>
              {pricing.discountTotal ? (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon Discount:</span>
                  <span>-{formatPaise(pricing.discountTotal)}</span>
                </div>
              ) : null}
              {pricing.shippingFee ? (
                <div className="flex justify-between text-slate-500">
                  <span>Shipping Fee:</span>
                  <span>{formatPaise(pricing.shippingFee)}</span>
                </div>
              ) : null}
              {pricing.codFee ? (
                <div className="flex justify-between text-slate-500">
                  <span>COD Charge:</span>
                  <span>{formatPaise(pricing.codFee)}</span>
                </div>
              ) : null}
            </div>

            {/* Payment History Log */}
            {order.payments && order.payments.length > 0 ? (
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-400 text-[10px] uppercase font-semibold block mb-1.5">
                  Payment History ({order.payments.length})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto font-mono text-[11px]">
                  {order.payments.map((p, idx) => (
                    <div key={idx} className="p-2 rounded bg-slate-50/80 border border-slate-200 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-800">
                          {formatPaise(p.amount)}{' '}
                          <span className="text-[10px] px-1 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold ml-1">
                            {p.mode}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {p.reference ? `Ref: ${p.reference} • ` : ''}
                          {new Date(p.at || Date.now()).toLocaleDateString('en-IN')}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500">{p.by?.name || 'Staff'}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Bigship Logistics Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Truck className="h-4 w-4 text-[#D4AF37]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
              Bigship Logistics & Tracking
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Logistics Partner:</span>
              <span className="font-semibold text-slate-800">
                {shipment.carrier || shipment.courierName || 'Bigship Auto Courier'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">AWB Code:</span>
              <span className="font-mono font-bold text-[#001244]">
                {shipment.awb || shipment.trackingNumber || 'Pending Dispatch'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Shipment Status:</span>
              <span className="font-mono text-slate-700 font-medium">
                {shipment.status || 'UNASSIGNED'}
              </span>
            </div>

            {/* Logistics Actions */}
            {canManageShipping ? (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                {!shipment.awb ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRetryShipment}
                      className="text-xs bg-slate-50 text-slate-700 border-slate-200"
                    >
                      Dispatch Bigship
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsAwbModalOpen(true)}
                      className="text-xs bg-slate-50 text-slate-700 border-slate-200"
                    >
                      Manual AWB
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsAwbModalOpen(true)}
                    className="text-xs bg-slate-50 text-slate-700 border-slate-200"
                  >
                    Edit AWB
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Reseller Programme Card (if Reseller Order) */}
      {isReseller ? (
        <div className="p-5 rounded-xl bg-purple-50/70 border border-purple-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold text-purple-900 uppercase tracking-wider block">
              Affiliate Reseller Order Architecture
            </span>
            <p className="text-xs text-purple-800">
              Reseller: <strong>{order.reselling.resellerBusinessName || order.reselling.reseller?.name || 'Affiliate Partner'}</strong>
              {' '}&bull; Settlement Status: <strong className="font-mono">{order.reselling.marginStatus || 'PENDING_HOLD'}</strong>
            </p>
          </div>

          <div className="text-right font-mono text-xs text-purple-900">
            <div>Reseller Margin: <strong className="text-sm font-bold text-emerald-700">{formatPaise(order.reselling.resellerMarginTotal || 0)}</strong></div>
            <div className="text-[11px] text-purple-700">Customer Printed Price: {formatPaise(order.reselling.customerFinalPrice || 0)}</div>
          </div>
        </div>
      ) : null}

      {/* Line Items Table with FIFO Batch Lineage */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-serif font-bold text-base text-[#001244]">
            Order Garments & FIFO Batch Allocations
          </h2>
          <p className="text-xs text-slate-500">
            Every garment line item displays its allocated FIFO batch for complete origin traceability.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
              <tr>
                <th className="py-3 px-4">Garment</th>
                <th className="py-3 px-4">Variant SKU & Size</th>
                <th className="py-3 px-4">Allocated FIFO Batch</th>
                <th className="py-3 px-4">Price / Unit</th>
                <th className="py-3 px-4">Qty</th>
                <th className="py-3 px-4 text-right">Line Total</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const itemTotal = (item.unitPrice || 0) * (item.qty || 1);

                return (
                  <tr key={item._id || idx} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title || item.productName}
                            className="h-12 w-10 object-cover rounded border border-slate-200"
                          />
                        ) : (
                          <div className="h-12 w-10 bg-slate-100 rounded border border-slate-200 flex items-center justify-center">
                            <ShoppingBag className="h-4 w-4 text-slate-400" />
                          </div>
                        )}
                        <span className="font-serif font-bold text-slate-800 block truncate max-w-xs">
                          {item.title || item.productName || 'Garment'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <span className="font-mono font-semibold text-[#001244] block">
                          {item.sku || '—'}
                        </span>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span>Size: {item.size || '—'}</span>
                          <span>&bull;</span>
                          <span className="inline-flex items-center gap-1">
                            {typeof item.color === 'object' && (item.color?.hex || item.color?.code) ? (
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block shrink-0"
                                style={{ backgroundColor: item.color.hex || item.color.code }}
                              />
                            ) : null}
                            <span>
                              Color: {typeof item.color === 'object' ? item.color?.name || '—' : item.color || '—'}
                            </span>
                          </span>
                        </span>
                      </div>
                    </td>

                    {/* Allocated FIFO Batch Number with direct lineage link */}
                    <td className="py-3 px-4">
                      {item.batchNo ? (
                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-xs text-[#001244] font-semibold hover:border-[#D4AF37] cursor-pointer"
                          onClick={() => {
                            if (item.batchId) navigate(`/inventory/batches/${item.batchId}`);
                          }}
                          title="View FIFO Batch Details"
                        >
                          <Layers className="h-3 w-3 text-[#D4AF37]" />
                          <span>{item.batchNo}</span>
                          {item.batchId ? <ExternalLink className="h-3 w-3 text-slate-400 ml-1" /> : null}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Auto-allocated FIFO</span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-slate-700">
                      {formatPaise(item.unitPrice || 0)}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {item.qty || 1}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-[#001244] text-right">
                      {formatPaise(itemTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Packing Proof Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-serif font-bold text-sm text-[#001244]">
              Quality Assurance & Packing Proof
            </h3>
            <p className="text-xs text-slate-500">
              Upload parcel packing photo/video to verify item condition prior to carrier handover.
            </p>
          </div>

          <label className="cursor-pointer">
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadProof}
              disabled={isUploadingProof}
              className="hidden"
            />
            <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5 mr-1.5 text-slate-400" />
              {isUploadingProof ? 'Uploading Proof...' : 'Upload Packing Proof'}
            </span>
          </label>
        </div>

        {order.packingProofs && order.packingProofs.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {order.packingProofs.map((proof, i) => (
              <a
                key={i}
                href={proof.url || proof}
                target="_blank"
                rel="noreferrer"
                className="group block relative rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
              >
                <img
                  src={proof.url || proof}
                  alt={`Packing proof ${i + 1}`}
                  className="h-24 w-full object-cover group-hover:scale-105 transition-transform"
                />
                <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1 rounded">
                  Proof {i + 1}
                </span>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic py-2">
            No packing proof photos attached yet.
          </p>
        )}
      </div>

      {/* Status Transition Modal */}
      {isStatusModalOpen && (
        <Modal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          title="Progress Order Fulfilment"
          description={`Update lifecycle status for order ${order.orderNo}.`}
          size="md"
        >
          <form onSubmit={handleStatusChange} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Target Status
              </label>
              <Select
                value={targetStatus}
                placeholder={null}
                onChange={(e) => setTargetStatus(e.target.value)}
                className="w-full bg-slate-50 border-slate-200"
              >
                <option value={ORDER_STATUS.CONFIRMED}>CONFIRMED</option>
                <option value={ORDER_STATUS.PACKED}>PACKED</option>
                <option value={ORDER_STATUS.READY_TO_SHIP}>READY TO SHIP</option>
                <option value={ORDER_STATUS.SHIPPED}>SHIPPED</option>
                <option value={ORDER_STATUS.DELIVERED}>DELIVERED</option>
                <option value={ORDER_STATUS.CANCELLED}>CANCELLED</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Reason / Internal Notes (Optional)
              </label>
              <Input
                placeholder="Dispatched via Blue Dart, handover verified..."
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            {(targetStatus === ORDER_STATUS.DELIVERED || targetStatus === ORDER_STATUS.COMPLETED) && (order?.dueAmount || 0) > 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                <span className="text-xs font-semibold text-amber-900 block">
                  Remaining Unpaid Amount: {formatPaise(order.dueAmount)}
                </span>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-amber-950 font-medium">
                  <input
                    type="checkbox"
                    checked={collectRemainingOnDelivery}
                    onChange={(e) => setCollectRemainingOnDelivery(e.target.checked)}
                    className="rounded border-slate-300 text-[#001244]"
                  />
                  <span>Record remaining {formatPaise(order.dueAmount)} as collected in Cash on delivery</span>
                </label>
              </div>
            ) : null}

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
                {isUpdatingStatus ? 'Updating...' : 'Confirm Status Transition'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Manual AWB Override Modal */}
      {isAwbModalOpen && (
        <Modal
          isOpen={isAwbModalOpen}
          onClose={() => setIsAwbModalOpen(false)}
          title="Shipping Details & AWB Update"
          description="Assign courier partner and tracking code for logistics dispatch (Bigship)."
          size="md"
        >
          <form onSubmit={handleManualAwb} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1.5">
                Select Courier Partner
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {[
                  'Blue Dart',
                  'Delhivery',
                  'Shadowfax',
                  'XpressBees',
                  'DTDC',
                  'Ekart',
                  'Amazon Shipping',
                  'India Post',
                ].map((partner) => (
                  <button
                    key={partner}
                    type="button"
                    onClick={() => setCourierName(partner)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                      courierName === partner
                        ? 'bg-[#001244] text-white border-[#001244]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {partner}
                  </button>
                ))}
              </div>
              <Input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="Or type custom courier name..."
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                AWB Tracking Code *
              </label>
              <Input
                value={awbCode}
                onChange={(e) => setAwbCode(e.target.value.toUpperCase())}
                placeholder="e.g. BLUEDART782194301 or 14389102391"
                className="w-full bg-slate-50 border-slate-200 font-mono uppercase"
              />
            </div>

            {order?.status !== ORDER_STATUS.SHIPPED && order?.status !== ORDER_STATUS.DELIVERED ? (
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={advanceToShipped}
                  onChange={(e) => setAdvanceToShipped(e.target.checked)}
                  className="rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                />
                <span className="font-medium">Automatically advance order status to SHIPPED</span>
              </label>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setIsAwbModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={isSavingAwb || !awbCode.trim()}
                className="bg-[#001244] text-white hover:bg-[#001c66]"
              >
                {isSavingAwb ? 'Saving...' : 'Update Shipping'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Payment Modal (Green Tree Parity) */}
      {isPaymentModalOpen && (
        <Modal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          title={`Record Payment — Order #${orderNo}`}
          description="Collect offline or gateway payment against current due amount."
          size="sm"
        >
          <form onSubmit={handleAddPayment} className="space-y-3.5 py-2 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center text-xs font-mono">
              <span className="text-slate-500">Current Balance Due:</span>
              <strong className="text-rose-600 font-bold text-sm">{formatPaise(order.dueAmount || 0)}</strong>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                Amount to Record (₹) *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                max={(order.dueAmount || 0) / 100}
                required
                value={paymentAmountRupees}
                onChange={(e) => setPaymentAmountRupees(e.target.value)}
                placeholder="0.00"
                className="font-mono font-bold text-[#001244]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                Payment Mode *
              </label>
              <Select
                value={paymentMode}
                placeholder={null}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
                <option value="BANK">Bank Transfer (NEFT / IMPS)</option>
                <option value="CARD">Debit / Credit Card</option>
                <option value="RAZORPAY">Razorpay Gateway</option>
              </Select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                Reference / Transaction ID
              </label>
              <Input
                placeholder="e.g. UPI Ref / Bank UTR / Cheque No"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                Internal Staff Note
              </label>
              <Input
                placeholder="e.g. Courier handed cash / Customer paid via phone"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPaymentModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingPayment}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              >
                {isSubmittingPayment ? 'Saving...' : 'Confirm Payment'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default OrderDetailPage;

