import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Sparkles,
  Download,
  Truck,
  ShieldCheck,
  ArrowRight,
  PackageCheck,
  Phone,
  Printer,
} from 'lucide-react';
import { storefrontService } from '../services/storefront.service';
import { formatPaise, Skeleton, printOrderInvoice, useToast } from '@younora/shared-ui';

export function OrderSuccessPage() {
  const { orderNo } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    async function loadOrder() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await storefrontService.getOrder(orderNo);
        const data = res?.data || res;
        setOrder(data);
      } catch (err) {
        setOrder(null);
        setLoadError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to retrieve your order details. Please check My Orders.'
        );
      } finally {
        setIsLoading(false);
      }
    }
    loadOrder();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [orderNo]);

  const handleDownloadInvoice = async () => {
    const targetOrderNo = order?.orderNo || orderNo;
    if (!targetOrderNo) return;
    try {
      setIsDownloading(true);
      const invType = order?.reselling?.isResellerOrder ? 'reselling' : 'internal';
      const blob = await storefrontService.downloadInvoice(targetOrderNo, invType);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Younora_Invoice_${targetOrderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not download tax invoice.');
    } finally {
      setIsDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-[#FAF7F2] min-h-screen py-16">
        <div className="max-w-3xl mx-auto px-4 space-y-6">
          <Skeleton className="h-40 w-full rounded-sm" />
          <Skeleton className="h-64 w-full rounded-sm" />
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="bg-[#FAF7F2] min-h-screen py-16 px-4">
        <div className="max-w-lg mx-auto bg-white border border-[#E2E6EE] rounded-sm p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#001244]">Order Details Unavailable</h1>
          <p className="text-xs text-slate-600">{loadError || 'We could not load this order.'}</p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/account/orders"
              className="px-5 py-2.5 bg-[#001244] text-[#FFE7A8] rounded-xs text-xs font-bold uppercase tracking-wider"
            >
              View My Orders
            </Link>
            <Link
              to="/products"
              className="px-5 py-2.5 border border-slate-300 text-slate-700 rounded-xs text-xs font-bold uppercase tracking-wider"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const shippingAddr = order?.shippingAddress || {};
  const isOnline = (order?.payment?.method || order?.paymentMethod) === 'ONLINE';
  const isResellerOrder = order?.reselling?.isResellerOrder || false;
  const grandTotal = order?.pricing?.grandTotal || 0;
  const marginTotal = order?.reselling?.marginTotal || 0;

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-10 md:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Celebration Header Card */}
        <div className="bg-[#001244] text-white p-8 sm:p-10 rounded-sm border border-[#D4AF37]/50 text-center relative overflow-hidden shadow-lg mb-8">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>

          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.25em] text-[#FFE7A8] block mb-1">
            Confirmed & Sealed with Artisan Excellence
          </span>
          <h1 className="  text-2xl sm:text-4xl font-bold tracking-tight">
            Thank You For Your Patronage
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
            Your couture order has been placed successfully and routed to our master artisans for inspection, steam finishing, and insured dispatch.
          </p>

          <div className="mt-6 inline-block bg-white/10 px-4 py-2 rounded-xs border border-white/20 font-mono text-sm tracking-wider">
            Order Reference: <span className="font-bold text-[#FFE7A8]">{order?.orderNo || orderNo}</span>
          </div>
        </div>

        {/* Reseller Earnings Badge if Reseller Order */}
        {isResellerOrder && marginTotal > 0 && (
          <div className="bg-emerald-50 border border-emerald-300 p-4 rounded-sm flex items-center justify-between mb-8 shadow-xs">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-emerald-700" />
              <div>
                <span className="  font-bold text-sm text-emerald-950 block">
                  Reseller Margin Recorded
                </span>
                <span className="text-xs text-emerald-800">
                  {formatPaise(marginTotal)} will be credited to your Reseller Wallet upon delivery clearance.
                </span>
              </div>
            </div>
            <span className="font-mono font-bold text-emerald-900 text-sm">
              +{formatPaise(marginTotal)}
            </span>
          </div>
        )}

        {/* Order Details Body */}
        <div className="bg-white rounded-sm border border-[#E2E6EE] divide-y divide-[#E2E6EE] shadow-xs mb-8">
          {/* Section 1: Purchased Silhouettes */}
          <div className="p-6">
            <h2 className="  font-bold text-base text-[#001244] mb-4">
              Garments in Atelier Order
            </h2>
            <div className="space-y-4">
              {Array.isArray(order?.items) &&
                order.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <div>
                      <span className="  font-bold text-[#001244] block">
                        {item.name}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px]">
                        Size: {item.size || 'M'} &bull; Shade:{' '}
                        {typeof item.color === 'object' ? item.color?.name : item.color || 'Artisan'} &bull; Qty: {item.qty}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#001244]">
                      {formatPaise(item.sellingPrice * (item.qty || 1))}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* Section 2: Delivery & Shipping Coordinates */}
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <div className="flex items-center gap-2 text-slate-700 font-bold uppercase tracking-wider mb-2">
                <Truck className="w-4 h-4 text-[#9A6700]" />
                <span>Delivery Address</span>
              </div>
              <p className="font-bold text-[#001244] text-sm">{shippingAddr.name}</p>
              <p className="text-slate-600 mt-1">{shippingAddr.line1}{shippingAddr.line2 ? `, ${shippingAddr.line2}` : ''}</p>
              <p className="text-slate-600">{shippingAddr.city}, {shippingAddr.state} - {shippingAddr.pincode}</p>
              <p className="text-slate-600 mt-1 flex items-center gap-1">
                <Phone className="w-3 h-3 text-slate-400" />
                <span>{shippingAddr.phone}</span>
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 text-slate-700 font-bold uppercase tracking-wider mb-2">
                <PackageCheck className="w-4 h-4 text-[#9A6700]" />
                <span>Payment & Logistics</span>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <p>
                  Payment Method:{' '}
                  <span className="font-semibold text-[#001244]">
                    {isOnline ? 'Online (Razorpay 256-bit Secured)' : 'Cash on Delivery (Doorstep)'}
                  </span>
                </p>
                <p>
                  Status:{' '}
                  <span className="font-semibold text-emerald-700">
                    {order?.payment?.status || (isOnline ? 'PAID' : 'COD_PENDING')}
                  </span>
                </p>
                <p>
                  Carrier:{' '}
                  <span className="font-semibold text-[#001244]">
                    Bigship Luxury Express Air
                  </span>
                </p>
                <p>
                  Total Charged:{' '}
                  <span className="font-mono font-bold text-[#001244]">
                    {formatPaise(grandTotal)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Official Invoices & Actions */}
          <div className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  printOrderInvoice({ order, isReseller: isResellerOrder });
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FAF7F2] border border-[#D4AF37] text-[#001244] hover:bg-[#F3EAD8] rounded-xs text-xs font-bold transition-colors shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#9A6700]" />
                <span>Print Tax Invoice</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadInvoice}
                disabled={isDownloading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xs text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-[#9A6700]" />
                <span>{isDownloading ? 'Downloading...' : 'Download Official GST Tax Invoice (PDF)'}</span>
              </button>
            </div>

            <Link
              to="/products"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#001244] hover:bg-[#001A5E] text-[#FFE7A8] rounded-xs text-xs font-bold uppercase tracking-widest transition-colors shadow-xs"
            >
              <span>Continue Shopping</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Concierge Support Note */}
        <div className="text-center text-xs text-slate-500">
          Need bespoke assistance with your order? Contact our atelier concierge at{' '}
          <a href="mailto:concierge@younora.com" className="text-[#9A6700] underline font-semibold">
            concierge@younora.com
          </a>{' '}
          or call +91 91234 56789.
        </div>
      </div>


    </div>
  );
}

export default OrderSuccessPage;

