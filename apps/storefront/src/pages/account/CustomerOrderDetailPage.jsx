import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Package,
  Calendar,
  Download,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  MapPin,
  CreditCard,
  Star,
  X,
  Loader2,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { storefrontService, loadRazorpayScript } from '../../services/storefront.service';
import { formatPaise, useToast, printOrderInvoice } from '@younora/shared-ui';

export function CustomerOrderDetailPage() {
  const { orderNo } = useParams();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [returnPhone, setReturnPhone] = useState('+91 83273 23942');

  // Review Modal State
  const [selectedReviewItem, setSelectedReviewItem] = useState(null);
  const [reviewFormData, setReviewFormData] = useState({
    rating: 5,
    title: '',
    comment: '',
    fitFeedback: 'TRUE_TO_SIZE',
  });
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Cancel Order State
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);
  const [isContinuingPurchase, setIsContinuingPurchase] = useState(false);

  const handleContinuePurchase = async () => {
    if (!order || !order.orderNo) return;
    let modalOpened = false;
    try {
      setIsContinuingPurchase(true);
      toast.info(`Initializing secure payment gateway for ${order.orderNo}...`);
      const initRes = await storefrontService.initializeOrderPayment(order.orderNo);
      const data = initRes?.data || initRes;
      const isSdkLoaded = await loadRazorpayScript();
      const keyId = data?.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '';

      if (typeof window !== 'undefined' && window.Razorpay && isSdkLoaded && data?.razorpayOrderId && keyId) {
        const options = {
          key: keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'YOUNORA LUXURY ATELIER',
          description: `Haute Couture Order ${order.orderNo}`,
          image: '/logo.png',
          order_id: data.razorpayOrderId,
          handler: async (response) => {
            try {
              toast.info('Verifying payment signature with bank gateway...');
              await storefrontService.verifyPayment({
                orderNo: order.orderNo,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              toast.success(`Payment verified! Order ${order.orderNo} confirmed.`);
              loadData();
            } catch (vErr) {
              toast.error(vErr?.response?.data?.message || 'Payment verification failed.');
            } finally {
              setIsContinuingPurchase(false);
            }
          },
          prefill: {
            name: data.customer?.name || order.shippingAddress?.name || '',
            email: data.customer?.email || '',
            contact: data.customer?.phone || order.shippingAddress?.phone || '',
          },
          theme: {
            color: '#001244',
          },
          modal: {
            ondismiss: () => {
              toast.info('Payment was cancelled or closed.');
              setIsContinuingPurchase(false);
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (failureRes) => {
          toast.error(failureRes?.error?.description || 'Payment declined by bank.');
          setIsContinuingPurchase(false);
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
        setIsContinuingPurchase(false);
      }
    }
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const orderData = await storefrontService.getOrder(orderNo);
      const ord = orderData?.data || orderData;

      // Exclude orders where online payment has not been successful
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
        setError('Order payment was incomplete. Unpaid online orders are not available.');
        setOrder(null);
        return;
      }

      setOrder(ord);

      // Attempt to load live tracking
      try {
        const trackRes = await storefrontService.getOrderTrack(orderNo);
        setTracking(trackRes?.data || trackRes);
      } catch {
        // Tracking might not be initialized yet for newly placed orders
        setTracking(null);
      }

      // Load return contact phone from store settings
      if (typeof storefrontService?.getSettings === 'function') {
        try {
          const resPromise = storefrontService.getSettings();
          if (resPromise?.then) {
            resPromise
              .then((res) => {
                const s = res?.data || res || {};
                const p = s?.store?.returnPhone || s?.returns?.returnPhone || s?.store?.phone;
                if (p) setReturnPhone(p);
              })
              .catch(() => { });
          }
        } catch {
          // Ignore settings fetch failure
        }
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to retrieve order');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (orderNo) {
      loadData();
    }
  }, [orderNo]);

  // Invoice Download
  const handleDownloadInvoice = async (type = 'TAX') => {
    try {
      setIsDownloadingInvoice(true);
      const res = await storefrontService.downloadInvoice(orderNo, type);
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
      toast.success(`Invoice downloaded successfully`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Invoice not yet available');
    } finally {
      setIsDownloadingInvoice(false);
    }
  };

  // Review Submit
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewFormData.comment.trim() || reviewFormData.comment.trim().length < 3) {
      toast.error('Review comment must be at least 3 characters');
      return;
    }

    try {
      setIsSubmittingReview(true);
      await storefrontService.submitReview({
        orderId: order._id,
        productId: selectedReviewItem.productId || selectedReviewItem.product?._id || selectedReviewItem.product,
        variantId: selectedReviewItem.variantId || selectedReviewItem.variant?._id,
        rating: Number(reviewFormData.rating),
        title: reviewFormData.title.trim() || undefined,
        comment: reviewFormData.comment.trim(),
        fitFeedback: reviewFormData.fitFeedback,
      });

      toast.success('Your verified review has been submitted for moderation');
      setSelectedReviewItem(null);
      setReviewFormData({ rating: 5, title: '', comment: '', fitFeedback: 'TRUE_TO_SIZE' });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to submit review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Cancel Order Submit
  const handleCancelOrder = async (e) => {
    e.preventDefault();
    try {
      setIsCancelling(true);
      await storefrontService.cancelOrder(orderNo, cancelReason.trim() || 'Customer requested cancellation');
      toast.success(`Order ${orderNo} has been cancelled`);
      setShowCancelModal(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to cancel order');
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs text-slate-500 bg-white rounded-lg border border-[#E2E6EE] shadow-xs">
        <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
        Loading order particulars...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="py-16 text-center bg-white rounded-lg border border-[#E2E6EE] shadow-xs p-6">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="  text-lg font-bold text-[#001244]">Order Not Found</h2>
        <p className="text-xs text-slate-500 mt-1 mb-6">
          {error || `Unable to locate order reference ${orderNo}`}
        </p>
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-2 py-2 px-4 rounded bg-[#001244] text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Orders</span>
        </Link>
      </div>
    );
  }

  const lineItems = order.items || order.lineItems || [];
  const canCancel = ['PENDING', 'CONFIRMED'].includes(order.orderStatus);
  const isOnline = (order.paymentMethod || order.payment?.method || 'ONLINE') === 'ONLINE';
  const isPaid = (order.paymentStatus || order.payment?.status) === 'PAID' || order.status === 'DELIVERED';
  const isPaymentPending = isOnline && !isPaid && (
    order.status === 'PENDING_PAYMENT' ||
    order.status === 'PENDING' ||
    order.orderStatus === 'PENDING_PAYMENT' ||
    order.orderStatus === 'PENDING' ||
    order.paymentStatus === 'PENDING' ||
    order.paymentStatus === 'FAILED'
  );

  // Timeline computation
  const stages = [
    { key: 'CONFIRMED', label: 'Confirmed', icon: CheckCircle2 },
    { key: 'PROCESSING', label: 'Crafting / Tailoring', icon: Package },
    { key: 'SHIPPED', label: 'Dispatched', icon: Truck },
    { key: 'DELIVERED', label: 'Delivered', icon: CheckCircle2 },
  ];

  const getStageIndex = (st) => {
    switch (st) {
      case 'PENDING':
      case 'CONFIRMED':
        return 0;
      case 'PROCESSING':
        return 1;
      case 'SHIPPED':
      case 'IN_TRANSIT':
      case 'OUT_FOR_DELIVERY':
        return 2;
      case 'DELIVERED':
        return 3;
      default:
        return 0;
    }
  };

  const currentStageIndex = order.orderStatus === 'CANCELLED' ? -1 : getStageIndex(order.orderStatus);

  return (
    <div className="space-y-6">
      {/* Pending Payment Notice Banner */}
      {isPaymentPending && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Payment for this order is currently pending. Complete your transaction to secure your reservation and unlock your official tax invoice.
            </span>
          </div>
          <button
            type="button"
            onClick={handleContinuePurchase}
            disabled={isContinuingPurchase}
            className="shrink-0 px-3.5 py-1.5 rounded bg-[#001244] text-white font-semibold hover:bg-[#001b66] transition-colors"
          >
            Complete Payment
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-3.5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-slate-100">
          <div>
            <Link
              to="/account/orders"
              className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-slate-500 hover:text-[#001244] mb-1.5"
            >
              <ArrowLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Back to All Orders</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h1 className="  text-base sm:text-2xl font-bold text-[#001244]">
                Order {order.orderNo}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-bold uppercase bg-slate-100 text-slate-800">
                {order.orderStatus}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 flex items-center gap-1.5">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
              <span>
                Placed on{' '}
                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {isPaymentPending ? (
              <button
                type="button"
                onClick={handleContinuePurchase}
                disabled={isContinuingPurchase}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] hover:brightness-105 text-[11px] sm:text-xs font-bold shadow-xs transition-all"
              >
                {isContinuingPurchase ? (
                  <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin text-[#001244]" />
                ) : (
                  <CreditCard className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#001244]" />
                )}
                <span>Continue Purchase</span>
              </button>
            ) : isPaid ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    printOrderInvoice({
                      order,
                      type: order.reselling?.isResellerOrder ? 'RESELLING' : 'TAX',
                      isReseller: Boolean(order.reselling?.isResellerOrder),
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded border border-black text-black bg-white hover:bg-slate-100 text-[11px] sm:text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                >
                  <Printer className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadInvoice(order.reselling?.isResellerOrder ? 'RESELLING' : 'TAX')
                  }
                  disabled={isDownloadingInvoice}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] sm:text-xs font-semibold transition-colors"
                >
                  {isDownloadingInvoice ? (
                    <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin text-[#001244]" />
                  ) : (
                    <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#9A6700]" />
                  )}
                  <span>Tax Invoice (PDF)</span>
                </button>
              </>
            ) : null}

            {canCancel && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] sm:text-xs font-semibold transition-colors"
              >
                <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Cancel Order</span>
              </button>
            )}

            <Link
              to={`/returns?orderNo=${order.orderNo}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded border border-[#D4AF37] text-[#9A6700] hover:bg-[#FFE7A8]/20 text-[11px] sm:text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Concierge Return</span>
            </Link>
          </div>
        </div>

        {/* Dispatch Timeline Tracker */}
        {order.orderStatus !== 'CANCELLED' && (
          <div className="pt-3.5 sm:pt-6 pb-1 sm:pb-2">
            <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block mb-2.5 sm:mb-4">
              Consignment Journey
            </span>
            <div className="grid grid-cols-4 gap-1 sm:gap-2 relative">
              {/* Background Inactive Track Line */}
              <div className="absolute top-[14px] sm:top-[18px] left-[12.5%] right-[12.5%] h-0.5 -translate-y-1/2 bg-slate-200 z-0" />

              {/* Active Progress Line */}
              {currentStageIndex > 0 && (
                <div
                  className="absolute top-[14px] sm:top-[18px] left-[12.5%] h-0.5 -translate-y-1/2 bg-gradient-to-r from-[#001244] to-[#D4AF37] z-0 transition-all duration-500"
                  style={{
                    width: `${(Math.max(0, currentStageIndex) / (stages.length - 1)) * 75}%`,
                  }}
                />
              )}

              {stages.map((stage, idx) => {
                const isPassed = idx <= currentStageIndex;
                const isCurrent = idx === currentStageIndex;
                const Icon = stage.icon;

                return (
                  <div key={stage.key} className="flex flex-col items-center text-center relative z-10">
                    <div
                      className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors mb-1 sm:mb-2 ${isPassed
                        ? 'bg-[#001244] text-[#D4AF37] shadow-xs'
                        : 'bg-white border-2 border-slate-300 text-slate-400'
                        } ${isCurrent ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-white' : ''}`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <span
                      className={`text-[9px] sm:text-[11px] font-semibold leading-tight ${isPassed ? 'text-[#001244]' : 'text-slate-400'
                        }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {(order.shipping?.courier || order.shipping?.awb || order.awbNumber || tracking?.courier || tracking?.awb) && (
              <div className="mt-3 sm:mt-4 p-2.5 sm:p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] sm:text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-slate-700">
                  <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#9A6700] shrink-0" />
                  <span>
                    Courier: <strong>{order.shipping?.courier || tracking?.courier || order.shipment?.carrier || 'Express Logistics'}</strong>
                  </span>
                  {(order.shipping?.awb || order.awbNumber || tracking?.awb) && (
                    <span className="font-mono text-slate-600 bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[10px] sm:text-xs">
                      AWB: <strong>{order.shipping?.awb || order.awbNumber || tracking?.awb}</strong>
                    </span>
                  )}
                </div>
                {(() => {
                  const rawTrackUrl = order.shipping?.trackingUrl || tracking?.trackingUrl;
                  let isSafeTrackUrl = false;
                  if (rawTrackUrl) {
                    try {
                      const parsed = new window.URL(rawTrackUrl);
                      isSafeTrackUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
                    } catch {
                      isSafeTrackUrl = false;
                    }
                  }
                  return isSafeTrackUrl ? (
                    <a
                      href={rawTrackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#001244] hover:underline flex items-center gap-1 shrink-0 text-[11px] sm:text-xs"
                    >
                      <span>Live Tracking</span>
                      <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </a>
                  ) : null;
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Line Items Table Card */}
      <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-3.5 sm:p-6">
        <h2 className="  text-xs sm:text-base font-bold text-[#001244] mb-3 pb-2 border-b border-slate-100">
          Garments & Silks in Order ({lineItems.length})
        </h2>

        <div className="divide-y divide-slate-100">
          {lineItems.map((item, idx) => (
            <div key={idx} className="py-3 sm:py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
                {item.image || item.thumbnail ? (
                  <img
                    src={item.image || item.thumbnail}
                    alt={item.title || item.productName || 'Garment'}
                    className="w-14 h-16 sm:w-16 sm:h-20 object-cover rounded bg-slate-100 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-16 sm:w-16 sm:h-20 bg-slate-100 rounded flex items-center justify-center text-slate-400 border border-slate-200 shrink-0">
                    <Package className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="  font-bold text-xs sm:text-sm text-[#001244] leading-snug truncate">
                    {item.name || item.title || item.productName || 'Royal Handloom Silks'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Size: <span className="font-medium text-slate-700">{item.size || item.variant?.size || 'Free Size'}</span>
                    {item.color && (
                      <>
                        {' '}&bull; Color: <span className="font-medium text-slate-700">{typeof item.color === 'object' ? item.color?.name || '—' : item.color}</span>
                      </>
                    )}
                  </p>
                  {item.batchNo && (
                    <span className="inline-block mt-0.5 font-mono text-[9px] sm:text-[10px] text-[#9A6700] bg-[#FFE7A8]/30 px-1.5 py-0.5 rounded border border-[#D4AF37]/30">
                      Batch: {item.batchNo}
                    </span>
                  )}
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Qty: {item.qty || item.quantity || 1} &times; {formatPaise(item.lineTotal ? Math.round(item.lineTotal / (item.qty || item.quantity || 1)) : (item.price || item.unitPrice || item.sellingPrice || 0))}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-50">
                <span className="font-mono font-bold text-xs sm:text-sm text-[#001244]">
                  {formatPaise(item.lineTotal || ((item.sellingPrice || item.price || item.unitPrice || 0) * (item.qty || item.quantity || 1)))}
                </span>

                {/* Verified Review Button */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReviewItem(item);
                    setReviewFormData({
                      rating: 5,
                      title: '',
                      comment: '',
                      fitFeedback: 'TRUE_TO_SIZE',
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Star className="w-3 h-3 text-[#D4AF37] fill-[#D4AF37]" />
                  <span>Write Review</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grid: Shipping Address & Order Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6">
        {/* Shipping Address */}
        <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-3.5 sm:p-5">
          <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-slate-100">
            <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#9A6700]" />
            <h3 className="  text-xs sm:text-sm font-bold text-[#001244]">
              Delivery Destination
            </h3>
          </div>
          {order.shippingAddress ? (
            <div className="text-[11px] sm:text-xs text-slate-600 space-y-0.5 sm:space-y-1">
              <p className="font-semibold text-slate-800 text-xs sm:text-sm">{order.shippingAddress.name}</p>
              <p>{order.shippingAddress.line1 || order.shippingAddress.addressLine1}</p>
              {(order.shippingAddress.line2 || order.shippingAddress.addressLine2) && (
                <p>{order.shippingAddress.line2 || order.shippingAddress.addressLine2}</p>
              )}
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state} —{' '}
                <span className="font-mono font-semibold">{order.shippingAddress.pincode}</span>
              </p>
              <p className="pt-1 sm:pt-2 text-slate-500">Mobile: +91 {order.shippingAddress.phone}</p>
            </div>
          ) : (
            <p className="text-[11px] sm:text-xs text-slate-400">Address details unavailable</p>
          )}
        </div>

        {/* Price Ledger Breakdown */}
        <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] shadow-xs p-3.5 sm:p-5">
          <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-slate-100">
            <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#9A6700]" />
            <h3 className="  text-xs sm:text-sm font-bold text-[#001244]">
              Financial Breakdown
            </h3>
          </div>

          <div className="space-y-1.5 sm:space-y-2 text-[11px] sm:text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Silks Subtotal</span>
              <span className="font-mono">
                {formatPaise(
                  order.subtotal ||
                  order.pricing?.itemsTotal ||
                  (Array.isArray(order.items)
                    ? order.items.reduce((sum, it) => sum + (it.lineTotal || (it.sellingPrice || it.price || 0) * (it.qty || it.quantity || 1)), 0)
                    : 0)
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Insured Dispatch</span>
              <span className="font-mono">
                {(order.shippingFee || order.pricing?.shippingFee || 0) > 0
                  ? formatPaise(order.shippingFee || order.pricing?.shippingFee)
                  : 'FREE'}
              </span>
            </div>
            {(order.discountAmount || order.pricing?.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon / Promotion Discount</span>
                <span className="font-mono">
                  -{formatPaise(order.discountAmount || order.pricing?.discount)}
                </span>
              </div>
            )}
            {(order.taxAmount || order.pricing?.gstTotal?.total || 0) > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>Integrated GST (12% Included)</span>
                <span className="font-mono">
                  {formatPaise(order.taxAmount || order.pricing?.gstTotal?.total)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-xs sm:text-sm text-[#001244]">
              <span>Grand Total</span>
              <span className="font-mono text-sm sm:text-base">
                {formatPaise(
                  order.grandTotal ||
                  order.pricing?.grandTotal ||
                  order.pricing?.finalPrice ||
                  order.totalAmount ||
                  (Array.isArray(order.items)
                    ? order.items.reduce((sum, it) => sum + (it.lineTotal || (it.sellingPrice || it.price || 0) * (it.qty || it.quantity || 1)), 0)
                    : 0)
                )}
              </span>
            </div>
            {(order.paidAmount || (order.paymentStatus === 'PAID' ? (order.grandTotal || order.pricing?.grandTotal) : 0)) > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Amount Paid</span>
                <span className="font-mono font-bold">
                  +{formatPaise(order.paidAmount || order.grandTotal || order.pricing?.grandTotal)}
                </span>
              </div>
            )}
            {(order.dueAmount || 0) > 0 ? (
              <div className="flex justify-between text-amber-800 font-semibold bg-amber-50/70 p-1.5 sm:p-2 rounded text-[11px] sm:text-xs">
                <span>Balance Due (Collect on Delivery)</span>
                <span className="font-mono font-bold">{formatPaise(order.dueAmount)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-emerald-800 text-[10px] sm:text-[11px] font-semibold pt-1">
                <span>Payment Settlement</span>
                <span>Fully Settled</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Concierge Returns Support Card (§6.7 / §7.8) */}
      <div className="bg-[#FAF7F2] rounded-xl sm:rounded-lg border border-[#EDE8DF] shadow-xs p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white border border-[#D4AF37]/50 flex items-center justify-center text-[#9A6700] shrink-0">
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <h3 className="  text-xs sm:text-sm font-bold text-[#001244]">
              Concierge Returns & Exchanges
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5">
              Every garment is backed by our 7-day inspection window. To initiate a return, call our concierge desk or request online.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={`tel:${returnPhone.replace(/\s+/g, '')}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded bg-[#001244] text-[#FFE7A8] hover:bg-[#001a5e] text-[11px] sm:text-xs font-semibold font-mono transition-colors"
          >
            <span>Call {returnPhone}</span>
          </a>
          <Link
            to={`/returns?orderNo=${order.orderNo}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded border border-slate-300 text-slate-700 hover:bg-white text-[11px] sm:text-xs font-medium transition-colors"
          >
            <span>Lodge Online</span>
          </Link>
        </div>
      </div>

      {/* Verified Review Modal */}
      {selectedReviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xl max-w-lg w-full p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-[#D4AF37] fill-[#D4AF37]" />
                <h3 className="  text-base font-bold text-[#001244]">
                  Write Verified Product Review
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReviewItem(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded text-xs flex items-center gap-3">
                <Package className="w-5 h-5 text-slate-400" />
                <span className="font-semibold text-slate-800">
                  {selectedReviewItem.title || selectedReviewItem.productName || 'Garment'}
                </span>
              </div>

              {/* Star Rating */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Your Rating *
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewFormData({ ...reviewFormData, rating: star })}
                      className="p-1 focus:outline-none"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${star <= reviewFormData.rating
                          ? 'text-[#D4AF37] fill-[#D4AF37]'
                          : 'text-slate-200'
                          }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-semibold text-slate-600 ml-2">
                    {reviewFormData.rating} / 5 Stars
                  </span>
                </div>
              </div>

              {/* Review Title */}
              <div>
                <label
                  htmlFor="review-title"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Review Headline (Optional)
                </label>
                <input
                  id="review-title"
                  type="text"
                  value={reviewFormData.title}
                  onChange={(e) =>
                    setReviewFormData({ ...reviewFormData, title: e.target.value })
                  }
                  placeholder="Exquisite handloom weave and royal drape"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              {/* Fit Feedback */}
              <div>
                <label
                  htmlFor="review-fit"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Garment Fit Assessment
                </label>
                <select
                  id="review-fit"
                  value={reviewFormData.fitFeedback}
                  onChange={(e) =>
                    setReviewFormData({ ...reviewFormData, fitFeedback: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-[#001244]"
                >
                  <option value="TRUE_TO_SIZE">True to Size (Tailored fit as expected)</option>
                  <option value="RUNS_SMALL">Runs Small (Snug around bust/waist)</option>
                  <option value="RUNS_LARGE">Runs Large (Relaxed / generous cut)</option>
                </select>
              </div>

              {/* Review Comment */}
              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Detailed Review *
                </label>
                <textarea
                  id="review-comment"
                  rows={4}
                  required
                  value={reviewFormData.comment}
                  onChange={(e) =>
                    setReviewFormData({ ...reviewFormData, comment: e.target.value })
                  }
                  placeholder="Share details about the fabric authenticity, embroidery craftsmanship, and overall wear..."
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-[#001244]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedReviewItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-5 py-2 text-xs font-semibold rounded bg-[#001244] text-white hover:bg-[#001b66] transition-colors disabled:opacity-50"
                >
                  {isSubmittingReview ? 'Submitting...' : 'Post Verified Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xl max-w-md w-full p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="  text-base font-bold text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Cancel Order {order.orderNo}
              </h3>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCancelOrder} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to cancel this order? Any prepaid amounts will be credited back via the original payment gateway within 5-7 business days.
              </p>

              <div>
                <label
                  htmlFor="cancel-reason"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Reason for Cancellation (Optional)
                </label>
                <textarea
                  id="cancel-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Need to change sizing or shipping address..."
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="px-5 py-2 text-xs font-semibold rounded bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
                >
                  {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}

export default CustomerOrderDetailPage;

