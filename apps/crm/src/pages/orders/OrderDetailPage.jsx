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
  printOrderInvoice,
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
  PackageCheck,
  ExternalLink,
  Lock,
  Eye,
  Printer,
} from 'lucide-react';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, PERMISSIONS } from '@younora/shared-constants';

export function OrderDetailPage() {
  const { orderNo } = useParams();
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canWriteOrders = isSuperAdmin || hasPermission(PERMISSIONS.ORDERS_WRITE);
  const canManageShipping = isSuperAdmin || hasPermission(PERMISSIONS.SHIPPING_MANAGE);
  const canViewInternalResellerInvoice =
    isSuperAdmin ||
    hasPermission(PERMISSIONS.RESELLERS_VIEW_SENSITIVE) ||
    hasPermission(PERMISSIONS.RESELLING_INVOICES_READ);

  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Status Change Modal
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Shipping & AWB Modal
  const [isAwbModalOpen, setIsAwbModalOpen] = useState(false);
  const [awbCode, setAwbCode] = useState('');
  const [courierName, setCourierName] = useState('Blue Dart');
  const [customCourier, setCustomCourier] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [shippedDate, setShippedDate] = useState('');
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
      const data = res?.data || res;

      // Exclude orders where online payment has not been successful
      const isOnline = (data?.paymentMethod === 'ONLINE' || data?.payment?.method === 'ONLINE');
      const isPaid =
        (data?.paymentStatus || data?.payment?.status) === 'PAID' ||
        ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(data?.status) ||
        ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(data?.orderStatus);
      const isUnsuccessfulOnline =
        isOnline &&
        !isPaid &&
        (data?.status === 'PENDING_PAYMENT' || data?.orderStatus === 'PENDING_PAYMENT' || ['PENDING', 'FAILED'].includes(data?.paymentStatus || data?.payment?.status));

      if (isUnsuccessfulOnline) {
        addToast({
          title: 'Payment Incomplete',
          message: `Order ${orderNo} has not completed online payment and cannot be accessed in CRM.`,
          type: 'warning',
        });
        navigate('/orders', { replace: true });
        return;
      }

      setOrder(data);
    } catch (err) {
      addToast({
        title: 'Failed to load order',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [orderNo, navigate, addToast]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!targetStatus) return;

    // Delivered Lock Enforcement (Spec §2.3)
    if (order?.status === ORDER_STATUS.DELIVERED) {
      if (!isSuperAdmin) {
        addToast({
          title: 'Delivered Order Locked',
          message: 'Delivered orders cannot be modified. Only Super Admins may override with an audited reason.',
          type: 'error',
        });
        return;
      }
      if (!statusNote.trim()) {
        addToast({
          title: 'Reason Required',
          message: 'Super Admin override of a DELIVERED order strictly requires an explanation.',
          type: 'warning',
        });
        return;
      }
    }

    // Shipped Transition Requirement (Spec §2.3)
    if (targetStatus === ORDER_STATUS.SHIPPED && !order?.shipping?.awb && !order?.awbNumber) {
      setIsStatusModalOpen(false);
      const currentCourier = order?.shipping?.courier || 'Blue Dart';
      const commonCouriers = ['Blue Dart', 'Delhivery', 'DTDC', 'Trackon', 'India Post', 'Xpressbees', 'Shadowfax', 'Ekart'];
      if (commonCouriers.includes(currentCourier)) {
        setCourierName(currentCourier);
        setCustomCourier('');
      } else {
        setCourierName('Other');
        setCustomCourier(currentCourier);
      }
      setAwbCode('');
      setTrackingUrl(order?.shipping?.trackingUrl || '');
      setShippedDate(new Date().toISOString().slice(0, 16));
      setAdvanceToShipped(true);
      setIsAwbModalOpen(true);
      addToast({
        title: 'Courier & AWB Required',
        message: 'Order cannot transition to SHIPPED without courier partner and AWB code.',
        type: 'warning',
      });
      return;
    }

    setIsUpdatingStatus(true);
    try {
      // If marking Delivered with unpaid balance and checkbox checked, record payment
      const effectiveDue = (order?.dueAmount && order.dueAmount > 0)
        ? order.dueAmount
        : Math.max(0, (order?.pricing?.grandTotal || 0) - (order?.paidAmount || 0));
      if (
        (targetStatus === ORDER_STATUS.DELIVERED || targetStatus === ORDER_STATUS.COMPLETED) &&
        effectiveDue > 0 &&
        collectRemainingOnDelivery
      ) {
        await orderService.addOrderPayment(orderNo, {
          amount: effectiveDue,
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
        note: statusNote.trim() || undefined,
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

    const selectedCourier = (courierName === 'Other' ? customCourier : courierName).trim() || 'Blue Dart';

    setIsSavingAwb(true);
    try {
      await orderService.updateOrderShipping(orderNo, {
        courier: selectedCourier,
        awb: awbCode.trim(),
        trackingUrl: trackingUrl.trim() || undefined,
        shippedAt: shippedDate ? new Date(shippedDate) : new Date(),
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
        title: 'Shipping Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSavingAwb(false);
    }
  };

  const handleDownloadInvoice = async (type = 'INTERNAL') => {
    try {
      addToast({
        title: 'Generating Invoice',
        message: `Streaming ${type} PDF document...`,
        type: 'info',
      });
      const res = await orderService.downloadInvoice(orderNo, type);
      const blob =
        res instanceof Blob
          ? res
          : res?.data instanceof Blob
            ? res.data
            : new Blob([res], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.style.display = 'none';
      link.href = url;
      link.setAttribute('download', `${type}_Invoice_${orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
        if (typeof window?.URL?.revokeObjectURL === 'function') {
          window.URL.revokeObjectURL(url);
        }
      }, 1000);
    } catch (err) {
      let errorMsg = err.message || 'Failed to download invoice';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          if (json?.message) errorMsg = json.message;
        } catch {
          // ignore parsing error
        }
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      addToast({
        title: 'Invoice Generation Failed',
        message: errorMsg,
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
        <h2 className="text-xl   font-bold text-[#001244]">Order Not Found</h2>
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
  const items = Array.isArray(order.items) ? order.items : [];
  const payment = order.payment || {};

  const calculatedItemsTotal = items.reduce(
    (sum, it) => sum + (it.lineTotal ?? ((it.sellingPrice ?? it.baseSellingPrice ?? it.unitPrice ?? 0) * (it.qty || 1))),
    0
  );
  const orderItemsTotal =
    (pricing.itemsTotal && pricing.itemsTotal > 0 ? pricing.itemsTotal : null) ??
    (pricing.subtotal && pricing.subtotal > 0 ? pricing.subtotal : null) ??
    calculatedItemsTotal;

  const orderGrandTotal =
    (pricing.grandTotal && pricing.grandTotal > 0 ? pricing.grandTotal : null) ??
    (pricing.finalPayable && pricing.finalPayable > 0 ? pricing.finalPayable : null) ??
    (pricing.finalPrice && pricing.finalPrice > 0 ? pricing.finalPrice : null) ??
    (pricing.orderTotal && pricing.orderTotal > 0 ? pricing.orderTotal : null) ??
    (order.totalAmount && order.totalAmount > 0 ? order.totalAmount : null) ??
    (order.totalPaise && order.totalPaise > 0 ? order.totalPaise : null) ??
    orderItemsTotal;

  const isOrderPaid = payment.status === 'PAID' || order.status === ORDER_STATUS.DELIVERED || order.status === ORDER_STATUS.SHIPPED;

  const orderPaidAmount =
    order.paidAmount && order.paidAmount > 0
      ? order.paidAmount
      : isOrderPaid
        ? orderGrandTotal
        : (pricing.payableNow && payment.method === 'COD' && payment.status === 'PARTIALLY_PAID' ? pricing.payableNow : 0);

  const orderDueAmount =
    order.dueAmount !== undefined && order.dueAmount !== null && (order.paidAmount > 0 || isOrderPaid)
      ? (isOrderPaid ? 0 : order.dueAmount)
      : isOrderPaid
        ? 0
        : Math.max(0, orderGrandTotal - orderPaidAmount);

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
              <h1 className="text-2xl   font-bold text-[#001244] tracking-wide font-mono select-all cursor-text" title="Order number (select text)">
                {order.orderNo}
              </h1>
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
          {/* Print Invoice (Direct Native Print Preview) */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              printOrderInvoice({
                order,
                type: isReseller ? 'RESELLING' : 'TAX',
                isReseller,
              });
            }}
            className="bg-white border-black text-black hover:bg-slate-100 font-semibold cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 mr-1 text-black" />
            {isReseller ? 'Print Buyer Invoice' : 'Print Tax Invoice'}
          </Button>

          {/* Simplified Invoice PDF Buttons */}
          {!isReseller ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownloadInvoice('TAX')}
              className="bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5 mr-1 text-slate-600" />
              Download Tax Invoice (PDF)
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownloadInvoice('RESELLING')}
                className="bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5 mr-1 text-slate-600" />
                Download Buyer Invoice (PDF)
              </Button>

              {canViewInternalResellerInvoice ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadInvoice('INTERNAL')}
                  className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5 mr-1 text-slate-500" />
                  Download Internal Wholesale Invoice (PDF)
                </Button>
              ) : null}
            </>
          )}

          {/* Status Progression Button (with Delivered Lock per Spec §2.3) */}
          {canWriteOrders && (
            order.status === ORDER_STATUS.DELIVERED ? (
              isSuperAdmin ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTargetStatus(ORDER_STATUS.DELIVERED);
                    setStatusNote('');
                    setIsStatusModalOpen(true);
                  }}
                  className="bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 font-semibold"
                >
                  <Lock className="h-3.5 w-3.5 mr-1.5 text-amber-700" />
                  Override Delivered Status (Super Admin)
                </Button>
              ) : (
                <span className="px-3 py-1.5 rounded text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Delivered (Locked)
                </span>
              )
            ) : order.status !== ORDER_STATUS.CANCELLED ? (
              <Button
                size="sm"
                onClick={() => {
                  // Preselect next logical status
                  if (order.status === ORDER_STATUS.PENDING_PAYMENT) setTargetStatus(ORDER_STATUS.CONFIRMED);
                  else if (order.status === ORDER_STATUS.CONFIRMED) setTargetStatus(ORDER_STATUS.PACKED);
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
            ) : null
          )}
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
            {canWriteOrders && orderDueAmount > 0 ? (
              <Button
                size="xs"
                onClick={() => {
                  setPaymentAmountRupees(orderDueAmount > 0 ? (orderDueAmount / 100).toString() : '');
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
                {orderDueAmount === 0 || isOrderPaid ? 'Fully Paid' : (payment.status || 'Pending')}
              </span>
            </div>

            {payment.razorpayPaymentId || payment.gatewayPaymentId ? (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Razorpay ID:</span>
                <span className="font-mono text-slate-600 text-[11px]">
                  {payment.razorpayPaymentId || payment.gatewayPaymentId}
                </span>
              </div>
            ) : null}

            {/* Total, Paid & Due 3-Column Box */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-center font-mono my-2">
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total</span>
                <span className="font-bold text-[#001244] text-xs">
                  {formatPaise(orderGrandTotal)}
                </span>
              </div>
              <div className="border-x border-slate-200">
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Paid</span>
                <span className="font-bold text-emerald-700 text-xs">
                  {formatPaise(orderPaidAmount)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Due</span>
                <span className={`font-bold text-xs ${orderDueAmount > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                  {formatPaise(orderDueAmount)}
                </span>
              </div>
            </div>

            {/* Pricing Line-Item Breakdown */}
            <div className="pt-2 border-t border-slate-100 space-y-1 font-mono">
              <div className="flex justify-between text-slate-500">
                <span>Items Subtotal:</span>
                <span>{formatPaise(orderItemsTotal)}</span>
              </div>
              {(pricing.discount || pricing.couponDiscount) ? (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon Discount:</span>
                  <span>-{formatPaise(pricing.discount || pricing.couponDiscount)}</span>
                </div>
              ) : null}
              {pricing.prepaidDiscount ? (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Prepaid Discount:</span>
                  <span>-{formatPaise(pricing.prepaidDiscount)}</span>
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
              {pricing.gstTotal?.total ? (
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>GST Total:</span>
                  <span>{formatPaise(pricing.gstTotal.total)}</span>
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

        {/* Shipping & Consignment Box (Green Tree Parity §2.3) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#D4AF37]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#001244]">
                Shipping & Delivery
              </span>
            </div>
            {canManageShipping ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const currentCourier = order.shipping?.courier || order.shipment?.courierName || order.shipment?.carrier || 'Blue Dart';
                  const commonCouriers = ['Blue Dart', 'Delhivery', 'DTDC', 'Trackon', 'India Post', 'Xpressbees', 'Shadowfax', 'Ekart'];
                  if (commonCouriers.includes(currentCourier)) {
                    setCourierName(currentCourier);
                    setCustomCourier('');
                  } else {
                    setCourierName('Other');
                    setCustomCourier(currentCourier);
                  }
                  setAwbCode(order.shipping?.awb || order.awbNumber || order.shipment?.awb || '');
                  setTrackingUrl(order.shipping?.trackingUrl || order.shipment?.trackingUrl || '');
                  setShippedDate(order.shipping?.shippedAt ? new Date(order.shipping.shippedAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16));
                  setIsAwbModalOpen(true);
                }}
                className="text-xs h-7 px-2.5 bg-slate-50 text-slate-700 border-slate-200"
              >
                {order.shipping?.awb || order.awbNumber ? 'Edit Courier & AWB' : '+ Assign Courier & AWB'}
              </Button>
            ) : null}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Courier Partner:</span>
              <span className="font-semibold text-slate-800">
                {order.shipping?.courier || order.shipment?.carrier || order.shipment?.courierName || '—'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">AWB Tracking Code:</span>
              <span className="font-mono font-bold text-[#001244]">
                {order.shipping?.awb || order.awbNumber || order.shipment?.awb || 'Pending Dispatch'}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">Shipped Date:</span>
              <span className="font-mono text-slate-700">
                {order.shipping?.shippedAt ? new Date(order.shipping.shippedAt).toLocaleString('en-IN') : '—'}
              </span>
            </div>

            {(order.shipping?.trackingUrl || order.shipment?.trackingUrl) ? (
              <div className="flex justify-between items-center pt-1 border-t border-slate-50">
                <span className="text-slate-500">Live Tracking:</span>
                <a
                  href={order.shipping?.trackingUrl || order.shipment?.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-blue-600 hover:underline flex items-center gap-1"
                >
                  Track Consignment <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Reseller Programme Card (if Reseller Order) */}
      {isReseller ? (() => {
        const resellerObj =
          order.reselling.reseller && typeof order.reselling.reseller === 'object'
            ? order.reselling.reseller
            : null;
        const resellerName =
          order.reselling.resellerBusinessName ||
          resellerObj?.resellerBusinessName ||
          resellerObj?.name ||
          'Unavailable';
        const resellerCode = order.reselling.resellerCode || resellerObj?.resellerCode || null;
        const marginAmount = order.reselling.resellerMarginTotal ?? order.reselling.marginTotal;
        const printedPrice =
          order.reselling.customerFinalPrice ??
          order.reselling.buyerAmount ??
          order.pricing?.finalPrice;
        const wholesaleBase =
          order.reselling.wholesaleTotal ??
          order.reselling.baseAmount ??
          order.pricing?.grandTotal;

        return (
          <div className="p-5 rounded-xl bg-purple-50/70 border border-purple-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-purple-900 uppercase tracking-wider block">
                Affiliate Reseller Order Architecture
              </span>
              <p className="text-xs text-purple-800">
                Reseller: <strong>{resellerName}</strong>
                {resellerCode ? <span className="font-mono text-[11px] ml-1.5 text-purple-700">({resellerCode})</span> : null}
                {' '}&bull; Settlement Status: <strong className="font-mono">{order.reselling.marginStatus || 'PENDING'}</strong>
              </p>
            </div>

            <div className="text-right font-mono text-xs text-purple-900 space-y-0.5">
              <div>
                Reseller Margin:{' '}
                <strong className="text-sm font-bold text-emerald-700">
                  {typeof marginAmount === 'number' ? formatPaise(marginAmount) : 'Unavailable'}
                </strong>
              </div>
              <div className="text-[11px] text-purple-700">
                Customer Printed Price:{' '}
                {typeof printedPrice === 'number' ? formatPaise(printedPrice) : 'Unavailable'}
              </div>
              {typeof wholesaleBase === 'number' ? (
                <div className="text-[11px] text-purple-700">
                  Wholesale Base: {formatPaise(wholesaleBase)}
                </div>
              ) : null}
            </div>
          </div>
        );
      })() : null}

      {/* Line Items Table with FIFO Batch Lineage */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="  font-bold text-base text-[#001244]">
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
                const unitPrice = item.sellingPrice ?? item.baseSellingPrice ?? item.unitPrice ?? 0;
                const itemTotal = item.lineTotal ?? (unitPrice * (item.qty || 1));
                const itemName = item.name || item.title || item.productName || 'Garment';

                return (
                  <tr key={item._id || idx} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={itemName}
                            className="h-12 w-10 object-cover rounded border border-slate-200"
                          />
                        ) : (
                          <div className="h-12 w-10 bg-slate-100 rounded border border-slate-200 flex items-center justify-center">
                            <ShoppingBag className="h-4 w-4 text-slate-400" />
                          </div>
                        )}
                        <span className="  font-bold text-slate-800 block truncate max-w-xs" title={itemName}>
                          {itemName}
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

                    {/* Allocated FIFO Batch Number with direct lineage link and easy selection */}
                    <td className="py-3 px-4">
                      {item.batchNo ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-xs text-[#001244] font-semibold">
                          <Layers className="h-3 w-3 text-[#D4AF37] shrink-0" />
                          <span
                            className={`select-all cursor-text ${item.batchId ? 'hover:underline cursor-pointer' : ''}`}
                            onClick={() => {
                              if (item.batchId) navigate(`/inventory/batches/${item.batchId}`);
                            }}
                            title={item.batchId ? 'View FIFO Batch Details' : 'Allocated Batch Number (Select text)'}
                          >
                            {item.batchNo}
                          </span>
                          {item.batchId ? <ExternalLink className="h-3 w-3 text-slate-400 ml-0.5" /> : null}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Auto-allocated FIFO</span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono">
                      <span className="font-medium text-slate-800 block">
                        {formatPaise(unitPrice)}
                      </span>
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
            <h3 className="  font-bold text-sm text-[#001244]">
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
          title={order?.status === ORDER_STATUS.DELIVERED ? 'Override Delivered Status (Super Admin)' : 'Progress Order Fulfilment'}
          description={`Update lifecycle status for order ${order.orderNo}.`}
          size="md"
        >
          <form onSubmit={handleStatusChange} className="space-y-4">
            {order?.status === ORDER_STATUS.DELIVERED && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Delivered Lock Override (Spec §2.3):</span>
                  <p className="mt-0.5 text-amber-800">
                    Delivered is a final state. As Super Admin, an explicit reason is strictly required to modify this order.
                  </p>
                </div>
              </div>
            )}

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
                {order?.status === ORDER_STATUS.DELIVERED ? 'Reason for Delivered Override (Mandatory) *' : 'Reason / Internal Notes (Optional)'}
              </label>
              <Input
                placeholder={order?.status === ORDER_STATUS.DELIVERED ? 'State reason for reopening delivered order...' : 'Dispatched via Blue Dart, handover verified...'}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                required={order?.status === ORDER_STATUS.DELIVERED}
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            {(targetStatus === ORDER_STATUS.DELIVERED || targetStatus === ORDER_STATUS.COMPLETED) && orderDueAmount > 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                <span className="text-xs font-semibold text-amber-900 block">
                  Remaining Unpaid Amount: {formatPaise(orderDueAmount)}
                </span>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-amber-950 font-medium">
                  <input
                    type="checkbox"
                    checked={collectRemainingOnDelivery}
                    onChange={(e) => setCollectRemainingOnDelivery(e.target.checked)}
                    className="rounded border-slate-300 text-[#001244]"
                  />
                  <span>Record remaining {formatPaise(orderDueAmount)} as collected in Cash on delivery</span>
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
                disabled={isUpdatingStatus || (order?.status === ORDER_STATUS.DELIVERED && !statusNote.trim())}
                className="bg-[#001244] text-white hover:bg-[#001c66]"
              >
                {isUpdatingStatus ? 'Updating...' : 'Confirm Status Transition'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Shipping Details & AWB Assignment Modal (Green Tree Parity §2.3) */}
      {isAwbModalOpen && (
        <Modal
          isOpen={isAwbModalOpen}
          onClose={() => setIsAwbModalOpen(false)}
          title="Shipping Details & AWB Assignment"
          description="Assign courier partner, tracking number, and dispatch date."
          size="md"
        >
          <form onSubmit={handleManualAwb} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1.5">
                Select Courier Partner *
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {[
                  'Blue Dart',
                  'Delhivery',
                  'DTDC',
                  'Trackon',
                  'India Post',
                  'Xpressbees',
                  'Shadowfax',
                  'Ekart',
                  'Other',
                ].map((partner) => (
                  <button
                    key={partner}
                    type="button"
                    onClick={() => {
                      setCourierName(partner);
                      if (partner !== 'Other') setCustomCourier('');
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${courierName === partner
                        ? 'bg-[#001244] text-white border-[#001244]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    {partner}
                  </button>
                ))}
              </div>
              {courierName === 'Other' && (
                <Input
                  value={customCourier}
                  onChange={(e) => setCustomCourier(e.target.value)}
                  placeholder="Type custom courier name..."
                  className="w-full bg-slate-50 border-slate-200 mt-1"
                  required
                />
              )}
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
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Live Tracking URL (Optional)
              </label>
              <Input
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="https://track.courier.com/..."
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Shipped Date & Time
              </label>
              <Input
                type="datetime-local"
                value={shippedDate}
                onChange={(e) => setShippedDate(e.target.value)}
                className="w-full bg-slate-50 border-slate-200 text-xs"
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
                disabled={isSavingAwb || !awbCode.trim() || (courierName === 'Other' && !customCourier.trim())}
                className="bg-[#001244] text-white hover:bg-[#001c66]"
              >
                {isSavingAwb ? 'Saving...' : 'Save Shipping Details'}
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
              <strong className="text-rose-600 font-bold text-sm">{formatPaise(orderDueAmount)}</strong>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#001244] uppercase mb-1">
                Amount to Record (₹) *
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                max={orderDueAmount > 0 ? orderDueAmount / 100 : undefined}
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

