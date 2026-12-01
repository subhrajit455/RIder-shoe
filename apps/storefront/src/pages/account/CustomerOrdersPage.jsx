import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Calendar,
  Download,
  ArrowRight,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  ShoppingBag,
  CreditCard,
  ChevronDown,
  Printer,
} from 'lucide-react';
import { storefrontService, loadRazorpayScript } from '../../services/storefront.service';
import { formatPaise, useToast, printOrderInvoice } from '@younora/shared-ui';

export function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [downloadingOrderNo, setDownloadingOrderNo] = useState(null);
  const [payingOrderNo, setPayingOrderNo] = useState(null);
  const toast = useToast();

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      const res = await storefrontService.getCustomerOrders();
      const list = res?.orders || res?.data || res || [];
      const rawList = Array.isArray(list) ? list : [];
      // Exclude orders where online payment has not been successful
      const validOrders = rawList.filter((ord) => {
        const isOnline = (ord?.paymentMethod === 'ONLINE' || ord?.payment?.method === 'ONLINE');
        const isPaid =
          (ord?.paymentStatus || ord?.payment?.status) === 'PAID' ||
          ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ord?.orderStatus) ||
          ['DELIVERED', 'COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(ord?.status);
        const isUnsuccessfulOnline =
          isOnline &&
          !isPaid &&
          (ord?.orderStatus === 'PENDING_PAYMENT' || ord?.status === 'PENDING_PAYMENT' || ['PENDING', 'FAILED'].includes(ord?.paymentStatus || ord?.payment?.status));

        if (isUnsuccessfulOnline) {
          return false;
        }
        return true;
      });
      setOrders(validOrders);
    } catch {
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleContinuePurchase = async (e, targetOrder) => {
    e.preventDefault();
    e.stopPropagation();
    const orderNo = targetOrder.orderNo;
    let modalOpened = false;
    try {
      setPayingOrderNo(orderNo);
      toast.info(`Initializing secure payment gateway for ${orderNo}...`);
      const initRes = await storefrontService.initializeOrderPayment(orderNo);
      const data = initRes?.data || initRes;
      const isSdkLoaded = await loadRazorpayScript();
      const keyId = data?.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '';

      if (typeof window !== 'undefined' && window.Razorpay && isSdkLoaded && data?.razorpayOrderId && keyId) {
        const options = {
          key: keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'YOUNORA LUXURY ATELIER',
          description: `Haute Couture Order ${orderNo}`,
          image: '/logo.png',
          order_id: data.razorpayOrderId,
          handler: async (response) => {
            try {
              toast.info('Verifying payment signature with bank gateway...');
              await storefrontService.verifyPayment({
                orderNo,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              toast.success(`Payment verified! Order ${orderNo} confirmed.`);
              loadOrders();
            } catch (vErr) {
              toast.error(vErr?.response?.data?.message || 'Payment verification failed.');
            } finally {
              setPayingOrderNo(null);
            }
          },
          prefill: {
            name: data.customer?.name || '',
            email: data.customer?.email || '',
            contact: data.customer?.phone || '',
          },
          theme: {
            color: '#001244',
          },
          modal: {
            ondismiss: () => {
              toast.info('Payment was cancelled or closed.');
              setPayingOrderNo(null);
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (failureRes) => {
          toast.error(failureRes?.error?.description || 'Payment declined by bank.');
          setPayingOrderNo(null);
        });
        modalOpened = true;
        rzp.open();
      } else {
        toast.error('Payment gateway could not be loaded. Please try again.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not initialize payment gateway.');
    } finally {
      if (!modalOpened) {
        setPayingOrderNo(null);
      }
    }
  };

  const handleDownloadInvoice = async (e, orderNo) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();
    try {
      setDownloadingOrderNo(orderNo);
      const res = await storefrontService.downloadInvoice(orderNo, 'TAX');
      const blob =
        res instanceof Blob
          ? res
          : res?.data instanceof Blob
            ? res.data
            : new Blob([res?.data || res], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.style.display = 'none';
      link.href = url;
      link.setAttribute('download', `Younora_Invoice_${orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
        if (typeof window?.URL?.revokeObjectURL === 'function') {
          window.URL.revokeObjectURL(url);
        }
      }, 1000);
      toast.success(`Tax invoice downloaded for ${orderNo}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Invoice not yet generated');
    } finally {
      setDownloadingOrderNo(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'PROCESSING')
      return ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.orderStatus);
    if (activeTab === 'SHIPPED')
      return ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(order.orderStatus);
    if (activeTab === 'DELIVERED') return order.orderStatus === 'DELIVERED';
    if (activeTab === 'CANCELLED')
      return ['CANCELLED', 'RETURNED', 'FAILED'].includes(order.orderStatus);
    return true;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'DELIVERED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            Delivered
          </span>
        );
      case 'SHIPPED':
      case 'IN_TRANSIT':
      case 'OUT_FOR_DELIVERY':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Truck className="w-3 h-3" />
            In Transit
          </span>
        );
      case 'CONFIRMED':
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3" />
            Processing
          </span>
        );
      case 'CANCELLED':
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3" />
            {status || 'Pending'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-slate-100">
          <div>
            <h2 className=" text-lg sm:text-xl font-bold text-[#001244]">
              My Orders & Garment Dispatches
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1">
              Review current consignments, batch lineage certifications, and official GST tax invoices.
            </p>
          </div>

          {/* Mobile Status Dropdown (Replaces overflowing tabs on small screens) */}
          <div className="sm:hidden w-full">
            <div className="relative">
              <select
                id="order-status-filter"
                value={activeTab}
                onChange={(e) => setActiveTab(e.target.value)}
                className="w-full appearance-none bg-slate-50 border border-[#E2E6EE] text-[#001244] text-xs font-semibold uppercase tracking-wider py-2 pl-3 pr-8 rounded-lg focus:outline-none focus:border-[#001244] focus:ring-1 focus:ring-[#001244]"
              >
                <option value="ALL">ALL</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="SHIPPED">SHIPPED</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Desktop Status Tabs (Visible on tablet & desktop >= sm) */}
          <div className="hidden sm:flex items-center gap-1">
            {['ALL', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${activeTab === tab
                  ? 'bg-[#001244] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Retrieving your bespoke orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-16 bg-[#FAF7F2]/50 rounded border border-dashed border-[#E2E6EE]">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="  text-base font-bold text-[#001244]">
              No Orders in This View
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              You haven't placed any orders matching this filter yet. Explore our handcrafted bridal and couture silhouettes.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 py-2 px-5 rounded bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
            >
              <span>Explore Collection</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const orderNo = order.orderNo || order._id;
              const lineItems = order.items || order.lineItems || [];
              const dateStr = order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
                : 'Recent';

              const calculatedItemsTotal = lineItems.reduce(
                (sum, it) => sum + (it.lineTotal || ((it.sellingPrice || it.price || it.unitPrice || 0) * (it.qty || it.quantity || 1))),
                0
              );
              const orderTotal =
                order.grandTotal ||
                order.pricing?.grandTotal ||
                order.pricing?.finalPrice ||
                order.totalAmount ||
                order.pricing?.orderTotal ||
                calculatedItemsTotal;

              const isPaid = (order.paymentStatus || order.payment?.status) === 'PAID' || order.status === 'DELIVERED';
              const paidVal = order.paidAmount ?? (isPaid ? orderTotal : (order.pricing?.payableNow || 0));
              const dueVal = order.dueAmount ?? (isPaid ? 0 : Math.max(0, orderTotal - paidVal));
              const isOnline = (order.paymentMethod || order.payment?.method || 'ONLINE') === 'ONLINE';
              const isPaymentPending = isOnline && !isPaid && (
                order.status === 'PENDING_PAYMENT' ||
                order.status === 'PENDING' ||
                order.orderStatus === 'PENDING_PAYMENT' ||
                order.orderStatus === 'PENDING' ||
                order.paymentStatus === 'PENDING' ||
                order.paymentStatus === 'FAILED' ||
                paidVal === 0
              );

              return (
                <div
                  key={orderNo}
                  className="border border-[#E2E6EE] rounded-xl sm:rounded-lg p-3.5 sm:p-5 hover:border-[#D4AF37] transition-all bg-white shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 sm:pb-4 border-b border-slate-100">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-xs sm:text-sm text-[#001244]">
                          {orderNo}
                        </span>
                        {getStatusBadge(order.status || order.orderStatus)}
                      </div>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {dateStr}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[9px] sm:text-[10px] uppercase font-mono text-slate-400 block">
                        Grand Total
                      </span>
                      <span className="font-mono font-bold text-sm sm:text-base text-[#001244]">
                        {formatPaise(orderTotal)}
                      </span>
                      {dueVal > 0 ? (
                        <span className="text-[10px] sm:text-[11px] font-mono font-bold text-amber-700 block">
                          Due: {formatPaise(dueVal)}
                        </span>
                      ) : paidVal > 0 ? (
                        <span className="text-[10px] sm:text-[11px] font-mono font-medium text-emerald-700 block">
                          Paid: {formatPaise(paidVal)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Line Items Preview */}
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {lineItems.map((item, idx) => {
                      const itemName = item.name || item.title || item.productName || 'Garment';
                      const itemQty = item.qty || item.quantity || 1;
                      const itemSize = item.size || item.variant?.size || 'Free';

                      return (
                        <div key={idx} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded">
                          {item.image || item.thumbnail ? (
                            <img
                              src={item.image || item.thumbnail}
                              alt={itemName}
                              className="w-12 h-14 object-cover rounded bg-slate-200"
                            />
                          ) : (
                            <div className="w-12 h-14 bg-slate-200 rounded flex items-center justify-center text-slate-400">
                              <Package className="w-6 h-6" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-semibold text-slate-800 truncate" title={itemName}>
                              {itemName}
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Qty: {itemQty} &bull; Size: {itemSize}
                            </p>
                            {item.batchNo && (
                              <span className="text-[10px] font-mono text-[#9A6700] block mt-0.5">
                                Batch: {item.batchNo}
                              </span>
                            )}
                            {item.color && (
                              <p className="text-[10px] text-slate-400">
                                Color: {typeof item.color === 'object' ? item.color?.name || '—' : item.color}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Card Actions Footer */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 text-xs">
                    <span className="text-[11px] sm:text-xs text-slate-500">
                      Payment:{' '}
                      <strong className="text-slate-700 uppercase">
                        {order.paymentMethod || order.payment?.method || 'Online'} ({order.paymentStatus || order.payment?.status || 'PENDING'})
                      </strong>
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                      {isPaymentPending ? (
                        <button
                          type="button"
                          onClick={(e) => handleContinuePurchase(e, order)}
                          disabled={payingOrderNo === orderNo}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] hover:brightness-105 text-[11px] sm:text-xs font-bold shadow-xs transition-all"
                        >
                          {payingOrderNo === orderNo ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#001244]" />
                          ) : (
                            <CreditCard className="w-3.5 h-3.5 text-[#001244]" />
                          )}
                          <span>Continue Purchase</span>
                        </button>
                      ) : isPaid ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              printOrderInvoice({ order });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D4AF37] text-[#001244] bg-[#FAF7F2] hover:bg-[#F3EAD8] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#9A6700]" />
                            <span>Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDownloadInvoice(e, orderNo)}
                            disabled={downloadingOrderNo === orderNo}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] sm:text-xs transition-colors"
                          >
                            {downloadingOrderNo === orderNo ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#001244]" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            <span>PDF</span>
                          </button>
                        </>
                      ) : null}

                      <Link
                        to={`/account/orders/${orderNo}`}
                        className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-3.5 py-1.5 rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors text-[11px] sm:text-xs font-medium ml-auto sm:ml-0"
                      >
                        <span>Details & Tracking</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default CustomerOrdersPage;

