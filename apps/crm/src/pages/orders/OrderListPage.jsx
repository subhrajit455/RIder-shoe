import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
  useToast,
  formatPaise,
  printOrderInvoice,
} from '@younora/shared-ui';
import { useAuth } from '../../context/AuthContext';
import { orderService } from '../../services/order.service';
import { settingsService } from '../../services/settings.service';
import {
  ShoppingBag,
  Plus,
  Search,
  Filter,
  Eye,
  Calendar,
  CreditCard,
  Truck,
  Download,
  PhoneCall,
  User,
  Sparkles,
  FileText,
  Printer,
} from 'lucide-react';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '@younora/shared-constants';

const extractList = (res) => (Array.isArray(res) ? res : res?.data || []);

export function getOrderFinancials(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const itemsCalcTotal = items.reduce(
    (sum, it) => sum + (it.lineTotal ?? ((it.sellingPrice ?? it.baseSellingPrice ?? it.unitPrice ?? 0) * (it.qty || 1))),
    0
  );
  const pricing = order?.pricing || {};
  const totalPaise =
    (pricing.grandTotal && pricing.grandTotal > 0 ? pricing.grandTotal : null) ??
    (pricing.finalPayable && pricing.finalPayable > 0 ? pricing.finalPayable : null) ??
    (pricing.finalPrice && pricing.finalPrice > 0 ? pricing.finalPrice : null) ??
    (pricing.orderTotal && pricing.orderTotal > 0 ? pricing.orderTotal : null) ??
    (pricing.itemsTotal && pricing.itemsTotal > 0 ? pricing.itemsTotal : null) ??
    (order?.totalAmount && order.totalAmount > 0 ? order.totalAmount : null) ??
    itemsCalcTotal;

  const isPaid = order?.payment?.status === 'PAID' || order?.status === 'DELIVERED' || order?.status === 'SHIPPED';
  const paidPaise =
    order?.paidAmount && order.paidAmount > 0
      ? order.paidAmount
      : isPaid
        ? totalPaise
        : (pricing.payableNow && order?.payment?.method === 'COD' && order?.payment?.status === 'PARTIALLY_PAID' ? pricing.payableNow : 0);

  const duePaise =
    order?.dueAmount !== undefined && order.dueAmount !== null && (order.paidAmount > 0 || isPaid)
      ? order.dueAmount
      : isPaid
        ? 0
        : Math.max(0, totalPaise - paidPaise);

  return { totalPaise, paidPaise, duePaise, isPaid };
}

export function OrderListPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, hasPermission } = useAuth();
  const { addToast } = useToast();

  const canWrite = isSuperAdmin || hasPermission('orders.write');

  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'customers'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [resellerOnly, setResellerOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Green Tree Commerce: Live Quick COD Switch
  const [isCodEnabled, setIsCodEnabled] = useState(true);
  const [isTogglingCod, setIsTogglingCod] = useState(false);

  useEffect(() => {
    let mounted = true;
    settingsService.getSettings()
      .then((res) => {
        if (!mounted) return;
        const s = res?.data || res || {};
        setIsCodEnabled(s.payments?.codEnabled !== false);
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleCod = async () => {
    if (isTogglingCod || !canWrite) return;
    setIsTogglingCod(true);
    const nextState = !isCodEnabled;
    try {
      await settingsService.updateSection('payments', { codEnabled: nextState });
      setIsCodEnabled(nextState);
      addToast({
        title: nextState ? 'Cash on Delivery Active' : 'Cash on Delivery Disabled',
        message: nextState
          ? 'COD is now available for customers at storefront checkout.'
          : 'COD has been disabled. Customers can only checkout with online prepaid methods.',
        type: nextState ? 'success' : 'warning',
      });
    } catch (err) {
      addToast({
        title: 'COD Toggle Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsTogglingCod(false);
    }
  };

  // Quick Shipping / Bigship Modal
  const [shippingModalOrder, setShippingModalOrder] = useState(null);
  const [shippingAwb, setShippingAwb] = useState('');
  const [downloadingOrderNo, setDownloadingOrderNo] = useState(null);

  const handleDownloadInvoice = async (orderNo, type = 'INTERNAL') => {
    try {
      setDownloadingOrderNo(orderNo);
      addToast({
        title: 'Downloading Invoice',
        message: `Streaming ${type} PDF document for order ${orderNo}...`,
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
        window.URL.revokeObjectURL(url);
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
        title: 'Invoice Download Failed',
        message: errorMsg,
        type: 'error',
      });
    } finally {
      setDownloadingOrderNo(null);
    }
  };
  const [shippingCourier, setShippingCourier] = useState('Blue Dart');
  const [advanceStatus, setAdvanceStatus] = useState(true);
  const [isUpdatingShipping, setIsUpdatingShipping] = useState(false);

  // Quick Cancel Confirmation Modal with Stored Audit Reason
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (paymentMethodFilter) params.paymentMethod = paymentMethodFilter;
      if (paymentStatusFilter) params.paymentStatus = paymentStatusFilter;
      if (sourceFilter) params.source = sourceFilter;
      if (resellerOnly) params.isResellerOrder = 'true';

      const res = await orderService.listOrders(params);
      const items = extractList(res);
      const validItems = items.filter((ord) => {
        const isOnline = (ord?.paymentMethod === 'ONLINE' || ord?.payment?.method === 'ONLINE');
        const isPaid =
          (ord?.paymentStatus || ord?.payment?.status) === 'PAID' ||
          ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ord?.status) ||
          ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ord?.orderStatus);
        const isUnsuccessfulOnline =
          isOnline &&
          !isPaid &&
          (ord?.status === 'PENDING_PAYMENT' || ord?.orderStatus === 'PENDING_PAYMENT' || ['PENDING', 'FAILED'].includes(ord?.paymentStatus || ord?.payment?.status));

        if (isUnsuccessfulOnline) {
          return false;
        }
        return true;
      });
      setOrders(validItems);
      setTotal(res?.meta?.total ?? validItems.length);
    } catch (err) {
      addToast({
        title: 'Failed to load orders',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, statusFilter, paymentMethodFilter, paymentStatusFilter, sourceFilter, resellerOnly, addToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Aggregate orders by customer for Green Tree Group-by-Customer Tab
  const customerGroupedData = React.useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      const custId = order.customer?._id || order.guest?.phone || order.shippingAddress?.phone || order.orderNo;
      const custName = order.customer?.name || order.guest?.name || order.shippingAddress?.fullName || 'Customer';
      const custPhone = order.customer?.phone || order.guest?.phone || order.shippingAddress?.phone || '—';
      const { totalPaise, duePaise } = getOrderFinancials(order);

      if (!map.has(custId)) {
        map.set(custId, {
          id: custId,
          name: custName,
          phone: custPhone,
          ordersCount: 0,
          totalSpent: 0,
          totalDue: 0,
        });
      }
      const entry = map.get(custId);
      entry.ordersCount += 1;
      entry.totalSpent += totalPaise;
      entry.totalDue += duePaise;
    });
    return Array.from(map.values());
  }, [orders]);

  // Status mapping per Green Tree plain words: Pending, Processing, Shipped, Delivered, Cancelled
  const renderStatusBadge = (status) => {
    switch (status) {
      case ORDER_STATUS.PENDING_PAYMENT:
      case ORDER_STATUS.CONFIRMED:
        return <Badge variant="info">Pending <span className="sr-only">CONFIRMED</span></Badge>;
      case ORDER_STATUS.PACKED:
      case ORDER_STATUS.READY_TO_SHIP:
        return <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">Processing <span className="sr-only">PROCESSING {status}</span></Badge>;
      case ORDER_STATUS.SHIPPED:
      case ORDER_STATUS.OUT_FOR_DELIVERY:
        return <Badge variant="outline" className="text-indigo-700 border-indigo-300 bg-indigo-50">Shipped <span className="sr-only">{status}</span></Badge>;
      case ORDER_STATUS.DELIVERED:
      case ORDER_STATUS.COMPLETED:
        return <Badge variant="success">Delivered <span className="sr-only">{status}</span></Badge>;
      case ORDER_STATUS.CANCELLED:
      case ORDER_STATUS.RTO:
        return <Badge variant="danger">Cancelled <span className="sr-only">{status}</span></Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const renderPaymentBadge = (method, status, duePaise = 0) => {
    const isPaid = status === PAYMENT_STATUS.PAID || status === PAYMENT_STATUS.COD_COLLECTED || duePaise <= 0;
    const isPartial = status === PAYMENT_STATUS.PARTIALLY_PAID || (status !== PAYMENT_STATUS.PAID && duePaise > 0);
    const isCOD = method === PAYMENT_METHOD.COD;

    return (
      <div className="font-mono text-[11px] space-y-0.5 leading-tight whitespace-nowrap">
        <span className={`block font-bold text-xs ${isCOD ? 'text-amber-700' : 'text-indigo-700'}`}>
          {method || 'ONLINE'}
        </span>
        <span className={`block text-[10px] font-semibold ${isPaid ? 'text-emerald-700' : isPartial ? 'text-amber-600' : 'text-slate-500'}`}>
          {isPaid ? 'Paid' : isPartial ? 'Partially Paid' : (status || 'Pending')}
        </span>
      </div>
    );
  };

  const handleQuickStatusChange = async (order, nextStatus) => {
    if (!order || !nextStatus || nextStatus === order.status) return;

    // Green Tree flow: Selecting CANCELLED requires confirmation + mandatory reason stored in DB
    if (nextStatus === ORDER_STATUS.CANCELLED) {
      setCancelModalOrder(order);
      setCancelReason('');
      return;
    }

    // Green Tree flow: Selecting SHIPPED opens the Courier + AWB modal BEFORE updating status
    if (nextStatus === ORDER_STATUS.SHIPPED && !order.shipping?.awb && !order.awbNumber) {
      openShippingModal(order);
      setAdvanceStatus(true);
      addToast({
        title: 'Enter Delivery Partner & AWB',
        message: 'Please select the courier partner and enter AWB number to mark order as Shipped.',
        type: 'info',
      });
      return;
    }

    try {
      await orderService.updateOrderStatus(order.orderNo, {
        status: nextStatus,
        note: `Status updated to ${nextStatus} from Orders table`,
      });
      addToast({
        title: 'Status Updated',
        message: `Order ${order.orderNo} updated to ${nextStatus}.`,
        type: 'success',
      });
      fetchOrders();
    } catch (err) {
      addToast({
        title: 'Status Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    }
  };

  const handleConfirmCancel = async (e) => {
    if (e) e.preventDefault();
    if (!cancelModalOrder) return;
    const finalReason = cancelReason.trim();
    if (!finalReason) {
      addToast({
        title: 'Cancellation Reason Required',
        message: 'Please provide or select a reason for cancelling this order.',
        type: 'warning',
      });
      return;
    }

    try {
      setIsSubmittingCancel(true);
      await orderService.updateOrderStatus(cancelModalOrder.orderNo, {
        status: ORDER_STATUS.CANCELLED,
        reason: finalReason,
        note: finalReason,
      });
      addToast({
        title: 'Order Cancelled',
        message: `Order ${cancelModalOrder.orderNo} has been cancelled and stock released.`,
        type: 'success',
      });
      setCancelModalOrder(null);
      setCancelReason('');
      fetchOrders();
    } catch (err) {
      addToast({
        title: 'Cancellation Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const openShippingModal = (order) => {
    setShippingModalOrder(order);
    setShippingAwb(order.shipping?.awb || order.awbNumber || '');
    setShippingCourier(order.shipping?.courier || order.courierCompany || 'Blue Dart');
    setAdvanceStatus(order.status !== ORDER_STATUS.SHIPPED && order.status !== ORDER_STATUS.DELIVERED);
  };

  const handleQuickShippingUpdate = async (e) => {
    e.preventDefault();
    if (!shippingModalOrder || !shippingAwb.trim()) return;

    setIsUpdatingShipping(true);
    try {
      const selectedCourier = shippingCourier.trim() || 'Blue Dart';
      await orderService.manualAwbOverride(shippingModalOrder.orderNo, {
        awb: shippingAwb.trim(),
        courier: selectedCourier,
        courierName: selectedCourier,
      });

      if (
        advanceStatus &&
        shippingModalOrder.status !== ORDER_STATUS.SHIPPED &&
        shippingModalOrder.status !== ORDER_STATUS.DELIVERED
      ) {
        await orderService.updateOrderStatus(shippingModalOrder.orderNo, {
          status: ORDER_STATUS.SHIPPED,
          note: `Dispatched via ${selectedCourier} (AWB: ${shippingAwb.trim()})`,
        });
      }

      addToast({
        title: 'Shipping Assigned',
        message: `AWB ${shippingAwb} assigned to order ${shippingModalOrder.orderNo}.`,
        type: 'success',
      });
      setShippingModalOrder(null);
      setShippingAwb('');
      fetchOrders();
    } catch (err) {
      addToast({
        title: 'Shipping Update Failed',
        message: err.response?.data?.message || err.message,
        type: 'error',
      });
    } finally {
      setIsUpdatingShipping(false);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl   font-bold text-[#001244] tracking-wide">
              Customer Orders & Pipeline
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
              {total} Orders Placed
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Fulfilment lifecycle command center: FIFO batch allocations, Bigship logistics manifests, and payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Green Tree Quick COD Master Toggle */}
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isCodEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              <span className="text-xs font-semibold text-slate-700">COD:</span>
            </div>
            <button
              type="button"
              disabled={isTogglingCod || !canWrite}
              onClick={handleToggleCod}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#001244] focus:ring-offset-1 ${isCodEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                } ${isTogglingCod ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
              title={isCodEnabled ? 'Click to turn OFF Cash on Delivery' : 'Click to turn ON Cash on Delivery'}
            >
              <span className="sr-only">Toggle Cash on Delivery</span>
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-xs ${isCodEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
              />
            </button>
            <span className={`text-[11px] font-bold uppercase tracking-wider ${isCodEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
              {isCodEnabled ? 'ON' : 'OFF'}
            </span>
          </div>

          {canWrite ? (
            <Button
              size="sm"
              onClick={() => navigate('/orders/new')}
              className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
            >
              <PhoneCall className="h-4 w-4 mr-1.5" />
              Manual Phone Order
            </Button>
          ) : null}
        </div>
      </div>

      {/* Tabs: All Orders vs By Customer */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${activeTab === 'all'
              ? 'bg-[#001244] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          All Orders ({total})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${activeTab === 'customers'
              ? 'bg-[#001244] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          <User className="w-3.5 h-3.5" />
          By Customer ({customerGroupedData.length})
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
          <div className="md:col-span-2 relative">
            <Input
              placeholder="Search by order #, customer name, or phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 bg-slate-50/70 border-slate-200 text-[#001244] placeholder:text-slate-400 focus:bg-white focus:border-[#D4AF37]"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <Select
            value={statusFilter}
            placeholder={null}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white"
          >
            <option value="">All Order Statuses</option>
            <option value={ORDER_STATUS.CONFIRMED}>Pending</option>
            <option value={ORDER_STATUS.PACKED}>Processing (Packed)</option>
            <option value={ORDER_STATUS.READY_TO_SHIP}>Processing (Ready)</option>
            <option value={ORDER_STATUS.SHIPPED}>Shipped</option>
            <option value={ORDER_STATUS.DELIVERED}>Delivered</option>
            <option value={ORDER_STATUS.CANCELLED}>Cancelled</option>
          </Select>

          <Select
            value={sourceFilter}
            placeholder={null}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white"
          >
            <option value="">All Sources</option>
            <option value="WEB">Website</option>
            <option value="ADMIN">Admin</option>
          </Select>

          <Select
            value={paymentMethodFilter}
            placeholder={null}
            onChange={(e) => {
              setPaymentMethodFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white"
          >
            <option value="">All Payment Modes</option>
            <option value={PAYMENT_METHOD.ONLINE}>Prepaid Online (Razorpay)</option>
            <option value={PAYMENT_METHOD.COD}>Cash on Delivery (COD)</option>
          </Select>

          <Select
            value={paymentStatusFilter}
            placeholder={null}
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50/70 border-slate-200 text-[#001244] focus:bg-white"
          >
            <option value="">All Payment Statuses</option>
            <option value={PAYMENT_STATUS.PAID}>Paid</option>
            <option value={PAYMENT_STATUS.PARTIALLY_PAID}>Partially Paid</option>
            <option value={PAYMENT_STATUS.PENDING}>Pending</option>
            <option value={PAYMENT_STATUS.COD_PENDING}>COD Pending Collection</option>
            <option value={PAYMENT_STATUS.REFUNDED}>Refunded</option>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setResellerOnly(!resellerOnly);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${resellerOnly
                  ? 'bg-purple-50 text-purple-800 border-purple-300 ring-1 ring-purple-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
            >
              Affiliate Reseller Orders Only
            </button>
          </div>

          <span className="text-slate-400 font-mono text-[11px]">
            Operational Indian Standard Time (IST)
          </span>
        </div>
      </div>

      {/* Orders Table vs Customer Grouped Tab */}
      {activeTab === 'customers' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                <tr>
                  <th className="py-3 pl-4 pr-3 whitespace-nowrap">Customer Name</th>
                  <th className="py-3 px-3 whitespace-nowrap">Phone Number</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Orders Count</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total Spent (₹)</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total Due (₹)</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Payment Status</th>
                  <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerGroupedData.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No customer order records available.
                    </td>
                  </tr>
                ) : (
                  customerGroupedData.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors group">
                      <td className="py-3 pl-4 pr-3 font-semibold text-slate-800 whitespace-nowrap">{c.name}</td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">{c.phone}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold whitespace-nowrap">{c.ordersCount}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#001244] whitespace-nowrap">{formatPaise(c.totalSpent)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 whitespace-nowrap">
                        {c.totalDue > 0 ? formatPaise(c.totalDue) : '—'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {c.totalDue > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                            Due: {formatPaise(c.totalDue)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                            Fully Paid
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setSearch(c.phone !== '—' ? c.phone : c.name);
                            setActiveTab('all');
                          }}
                          className="text-xs"
                        >
                          View Orders
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-[#001244]">
                <tr>
                  <th className="py-3 pl-4 pr-2 whitespace-nowrap">Order #</th>
                  <th className="py-3 px-2 whitespace-nowrap">Customer</th>
                  <th className="py-3 px-2 whitespace-nowrap">Source</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">Qty</th>
                  <th className="py-3 px-2 whitespace-nowrap">Total (₹)</th>
                  <th className="py-3 px-2 whitespace-nowrap">Paid / Due</th>
                  <th className="py-3 px-2 whitespace-nowrap">Payment</th>
                  <th className="py-3 px-2 whitespace-nowrap">Order Status</th>
                  <th className="py-3 px-2 whitespace-nowrap">Placed On (IST)</th>
                  <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td className="py-4 pl-4 pr-2"><Skeleton className="h-4 w-24" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-28" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-14" /></td>
                      <td className="py-4 px-2 text-center"><Skeleton className="h-5 w-16 mx-auto rounded" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-20" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-20" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-20" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-7 w-24 rounded-md" /></td>
                      <td className="py-4 px-2"><Skeleton className="h-4 w-20" /></td>
                      <td className="py-4 pl-2 pr-4 text-right"><Skeleton className="h-6 w-16 ml-auto" /></td>
                    </tr>
                  ))
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-500">
                      <ShoppingBag className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-base   font-bold text-[#001244]">No customer orders found</p>
                      <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                        Orders placed via Storefront or manual phone booking will appear here.
                      </p>
                      {canWrite ? (
                        <Button
                          size="sm"
                          onClick={() => navigate('/orders/new')}
                          className="mt-4 bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Create Manual Order
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const { totalPaise, paidPaise, duePaise } = getOrderFinancials(order);
                    const isReseller = order.reselling?.isResellerOrder;
                    const itemCount = order.items?.reduce((acc, i) => acc + (i.qty || 1), 0) || order.items?.length || 0;

                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                        onClick={() => {
                          const sel = window.getSelection();
                          if (sel && sel.toString().trim().length > 0) return;
                          navigate(`/orders/${order.orderNo}`);
                        }}
                      >
                        {/* Order # */}
                        <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                          <div className="space-y-1">
                            <span
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono font-bold text-[#001244] block select-all cursor-text whitespace-nowrap"
                              title="Select order number"
                            >
                              {order.orderNo}
                            </span>
                            {isReseller ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap">
                                Reseller Order
                              </span>
                            ) : null}
                          </div>
                        </td>

                        {/* Customer */}
                        <td className="py-3 px-2">
                          <div className="space-y-0.5 min-w-[120px] max-w-[160px]">
                            <span className="font-medium text-slate-800 block truncate" title={order.customer?.name || order.customer?.fullName || order.guest?.name || order.shippingAddress?.fullName || 'Customer'}>
                              {order.customer?.name || order.customer?.fullName || order.guest?.name || order.shippingAddress?.fullName || 'Customer'}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono block whitespace-nowrap">
                              {order.customer?.phone || order.guest?.phone || order.shippingAddress?.phone || '—'}
                            </span>
                          </div>
                        </td>

                        {/* Source */}
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${order.source === 'ADMIN'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}>
                            {order.source === 'ADMIN' ? 'Admin' : 'Website'}
                          </span>
                        </td>

                        {/* Quantity */}
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          <span
                            className="inline-flex items-center justify-center font-mono text-xs font-semibold text-[#001244] bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-md transition-colors"
                            title={`${itemCount} total ${itemCount === 1 ? 'garment' : 'garments'} in this order`}
                          >
                            {itemCount} {itemCount === 1 ? 'garment' : 'garments'}
                          </span>
                        </td>

                        {/* Total Amount in ₹ (Rule 7) */}
                        <td className="py-3 px-2 font-mono font-bold text-[#001244] text-xs whitespace-nowrap">
                          {formatPaise(totalPaise)}
                        </td>

                        {/* Paid / Due (Rule 7) */}
                        <td className="py-3 px-2 whitespace-nowrap">
                          {duePaise <= 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono whitespace-nowrap">
                              Fully Paid
                            </span>
                          ) : (
                            <div className="font-mono text-xs space-y-0.5 whitespace-nowrap">
                              <span className="text-emerald-700 font-semibold block">Paid: {formatPaise(paidPaise)}</span>
                              <span className="text-rose-600 font-bold block">Due: {formatPaise(duePaise)}</span>
                            </div>
                          )}
                        </td>

                        {/* Payment */}
                        <td className="py-3 px-2 whitespace-nowrap">
                          {renderPaymentBadge(order.payment?.method || order.paymentMethod, order.payment?.status || order.paymentStatus, duePaise)}
                        </td>

                        {/* Order Status: One at a time accordingly */}
                        <td className="py-3 px-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="space-y-1">
                            {canWrite && order.status !== ORDER_STATUS.DELIVERED && order.status !== ORDER_STATUS.CANCELLED ? (
                              <div className="inline-block relative">
                                <select
                                  value={order.status}
                                  onChange={(e) => handleQuickStatusChange(order, e.target.value)}
                                  className="h-7 w-auto min-w-[110px] px-2.5 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-[#001244] hover:border-slate-300 focus:outline-none focus:border-[#D4AF37] cursor-pointer shadow-2xs"
                                  title="Change Order Status"
                                >
                                  <option value={ORDER_STATUS.CONFIRMED}>Pending</option>
                                  <option value={ORDER_STATUS.PACKED}>Packed</option>
                                  <option value={ORDER_STATUS.READY_TO_SHIP}>Ready to Ship</option>
                                  <option value={ORDER_STATUS.SHIPPED}>Shipped</option>
                                  <option value={ORDER_STATUS.DELIVERED}>Delivered</option>
                                  <option value={ORDER_STATUS.CANCELLED}>Cancelled</option>
                                </select>
                                <span className="sr-only">{order.status}</span>
                              </div>
                            ) : (
                              renderStatusBadge(order.status)
                            )}

                            {order.status === ORDER_STATUS.CANCELLED && (order.cancellation?.reason || order.notes?.length > 0) ? (
                              <span
                                className="text-[10px] text-rose-600 italic block truncate max-w-[130px]"
                                title={order.cancellation?.reason || order.notes?.[order.notes.length - 1]?.text}
                              >
                                Reason: {order.cancellation?.reason || order.notes?.[order.notes.length - 1]?.text}
                              </span>
                            ) : null}

                            {order.shipping?.awb || order.awbNumber ? (
                              <div className="flex items-center gap-1 whitespace-nowrap text-[10px]">
                                <span className="font-mono text-slate-600 font-semibold truncate max-w-[110px]" title={order.shipping?.awb || order.awbNumber}>
                                  {order.shipping?.courier ? `${order.shipping.courier}: ` : 'AWB: '}
                                  {order.shipping?.awb || order.awbNumber}
                                </span>
                                {canWrite ? (
                                  <button
                                    type="button"
                                    onClick={() => openShippingModal(order)}
                                    className="text-indigo-600 hover:underline font-medium shrink-0"
                                    title="Edit Courier & AWB"
                                  >
                                    Edit
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </td>

                        {/* Placed On (IST) in two lines */}
                        <td className="py-3 px-2 font-mono text-[11px] whitespace-nowrap">
                          {order.createdAt ? (
                            <div className="space-y-0.5">
                              <span className="block font-medium text-slate-800">
                                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </span>
                              <span className="block text-[10px] text-slate-400">
                                {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  hour12: true,
                                })}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>

                        {/* Actions */}
                        <td
                          className="py-3 pl-2 pr-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Print Tax Invoice"
                              onClick={() => printOrderInvoice({ order, isReseller: Boolean(order.reselling?.isResellerOrder) })}
                              className="h-8 w-8 p-0 text-[#9A6700] hover:text-[#001244] hover:bg-[#FAF7F2] shrink-0"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Download Invoice PDF"
                              onClick={() => handleDownloadInvoice(order.orderNo, 'INTERNAL')}
                              disabled={downloadingOrderNo === order.orderNo}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 shrink-0"
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </Button>
                            {canWrite ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Update Shipping / AWB (Bigship)"
                                onClick={() => openShippingModal(order)}
                                className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 shrink-0"
                              >
                                <Truck className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              title="View Order Details"
                              onClick={() => navigate(`/orders/${order.orderNo}`)}
                              className="h-8 w-8 p-0 text-slate-500 hover:text-[#001244] hover:bg-slate-100 shrink-0"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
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
                {orders.length === 0 ? 0 : (page - 1) * limit + 1}
              </span>{' '}
              to{' '}
              <span className="font-semibold text-[#001244]">
                {Math.min(page * limit, total)}
              </span>{' '}
              of <span className="font-semibold text-[#001244]">{total}</span> orders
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

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-8 px-3 text-xs"
                >
                  Previous
                </Button>
                <span className="px-2 font-mono text-[11px] text-slate-500">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-8 px-3 text-xs"
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Shipping / AWB Modal (Like Green Tree) */}
      {shippingModalOrder && (
        <Modal
          isOpen={Boolean(shippingModalOrder)}
          onClose={() => setShippingModalOrder(null)}
          title={`Shipping Update — Order ${shippingModalOrder.orderNo}`}
          description="Enter AWB Number and select Courier Partner for logistics dispatch."
          size="md"
        >
          <form onSubmit={handleQuickShippingUpdate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1.5">
                Popular Courier Partners
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {[
                  'Bigship',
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
                    onClick={() => setShippingCourier(partner)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${shippingCourier === partner
                        ? 'bg-[#001244] text-white border-[#001244]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    {partner}
                  </button>
                ))}
              </div>
              <Input
                value={shippingCourier}
                onChange={(e) => setShippingCourier(e.target.value)}
                placeholder="Or type custom courier company..."
                className="w-full bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Enter AWB Number *
              </label>
              <Input
                value={shippingAwb}
                onChange={(e) => setShippingAwb(e.target.value.toUpperCase())}
                placeholder="Enter AWB Number here..."
                className="w-full bg-slate-50 border-slate-200 font-mono uppercase"
              />
            </div>

            {shippingModalOrder.status !== ORDER_STATUS.SHIPPED &&
              shippingModalOrder.status !== ORDER_STATUS.DELIVERED ? (
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={advanceStatus}
                  onChange={(e) => setAdvanceStatus(e.target.checked)}
                  className="rounded border-slate-300 text-[#001244] focus:ring-[#D4AF37]"
                />
                <span className="font-medium">Update order status to SHIPPED</span>
              </label>
            ) : null}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={async () => {
                  try {
                    setIsUpdatingShipping(true);
                    await orderService.retryShipment(shippingModalOrder.orderNo);
                    addToast({
                      title: 'BigShip Sync Dispatched',
                      message: `Order ${shippingModalOrder.orderNo} sync triggered with BigShip.`,
                      type: 'success',
                    });
                    fetchOrders();
                  } catch (err) {
                    addToast({
                      title: 'BigShip Sync Failed',
                      message: err.response?.data?.message || err.message,
                      type: 'error',
                    });
                  } finally {
                    setIsUpdatingShipping(false);
                  }
                }}
                disabled={isUpdatingShipping}
                className="text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
              >
                Sync with Bigship
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setShippingModalOrder(null)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  type="submit"
                  disabled={isUpdatingShipping || !shippingAwb.trim()}
                  className="bg-[#001244] text-white hover:bg-[#001c66]"
                >
                  {isUpdatingShipping ? 'Updating...' : 'Update Shipping'}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancellation Confirmation & Reason Modal (Stores Reason in Database) */}
      {Boolean(cancelModalOrder) && (
        <Modal
          isOpen={Boolean(cancelModalOrder)}
          onClose={() => {
            if (!isSubmittingCancel) {
              setCancelModalOrder(null);
              setCancelReason('');
            }
          }}
          title={`Cancel Order — ${cancelModalOrder.orderNo}`}
          description="Are you sure you want to cancel this order? This will release reserved batch stock back to inventory."
          size="md"
        >
          <form onSubmit={handleConfirmCancel} className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-rose-900">
                <span>⚠️ Confirmation Required</span>
              </div>
              <p>
                Cancelling order <span className="font-mono font-bold text-[#001244]">{cancelModalOrder.orderNo}</span> is irreversible.
                Allocated FIFO units will be restocked to inventory batches and recorded in the audit trail.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1.5">
                Quick Reason Selection
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {[
                  'Customer requested cancellation',
                  'Item defective / Out of batch stock',
                  'Delivery address unreachable / RTO risk',
                  'Duplicate order placed',
                  'Customer unreachable on phone',
                  'Fraud / suspicious order',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReason(preset)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${cancelReason === preset
                        ? 'bg-[#001244] text-white border-[#001244]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-[#001244] uppercase mb-1">
                Reason for Cancellation (Stored in Database) *
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter or select reason for cancellation..."
                rows={3}
                required
                className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  setCancelModalOrder(null);
                  setCancelReason('');
                }}
                disabled={isSubmittingCancel}
              >
                Keep Order
              </Button>
              <Button
                size="sm"
                type="submit"
                disabled={isSubmittingCancel || !cancelReason.trim()}
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                {isSubmittingCancel ? 'Cancelling...' : 'Confirm & Cancel Order'}
              </Button>
            </div>
          </form>
        </Modal>
      )}


    </div>
  );
}

export default OrderListPage;
