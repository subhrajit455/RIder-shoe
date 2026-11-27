import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Download,
  Calendar,
  Search,
  Filter,
  Loader2,
  ExternalLink,
  HelpCircle,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { formatPaise, useToast } from '@younora/shared-ui';

export function ResellerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingOrderNo, setDownloadingOrderNo] = useState(null);
  const toast = useToast();

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      const res = await storefrontService.getResellerOrders();
      const list = res?.data || res?.orders || res || [];
      setOrders(Array.isArray(list) ? list : []);
    } catch {
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleDownloadInvoice = async (e, orderNo) => {
    e.preventDefault();
    try {
      setDownloadingOrderNo(orderNo);
      const res = await storefrontService.downloadInvoice(orderNo, 'RESELLING');
      const blob = new Blob([res.data || res], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Retail_Customer_Invoice_${orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`Retail invoice downloaded for ${orderNo}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Invoice not yet generated');
    } finally {
      setDownloadingOrderNo(null);
    }
  };

  const getMarginStatusChip = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800">
            AVAILABLE
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800">
            7-DAY HOLD
          </span>
        );
      case 'EXPECTED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
            EXPECTED
          </span>
        );
      case 'PAID':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-100 text-purple-800">
            PAID OUT
          </span>
        );
      case 'REVERSED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-800">
            REVERSED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-800">
            {status || 'EXPECTED'}
          </span>
        );
    }
  };

  const filteredOrders = orders.filter((ord) => {
    const status = ord.marginStatus || ord.reselling?.marginStatus || ord.resellerMarginStatus || 'EXPECTED';
    if (activeTab !== 'ALL' && status !== activeTab) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const orderNo = (ord.orderNo || '').toLowerCase();
      const buyerName = (ord.shippingAddress?.name || '').toLowerCase();
      return orderNo.includes(q) || buyerName.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-2xs p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 mb-4 sm:mb-6 border-b border-slate-100">
          <div>
            <h1 className="  text-lg sm:text-2xl font-bold text-[#001244] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-[#9A6700]" />
              <span>Reseller Consignments & Margins</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
              Review your profit margins per garment and forward white-labeled client invoices.
            </p>
          </div>

          <div className="w-full sm:w-auto">
            <div className="relative">
              <input
                type="text"
                placeholder="Search order no / customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#001244] w-full sm:w-64"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 mb-4">
          {[
            { id: 'ALL', label: 'All Orders' },
            { id: 'AVAILABLE', label: 'Available (Cleared)' },
            { id: 'PENDING', label: '7-Day Hold' },
            { id: 'EXPECTED', label: 'In Transit (Expected)' },
            { id: 'PAID', label: 'Paid Out' },
            { id: 'REVERSED', label: 'Reversed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${activeTab === tab.id
                  ? 'bg-[#001244] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="py-16 sm:py-20 text-center text-xs text-slate-500">
            <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
            Loading reseller consignments...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-12 sm:py-16 px-4 bg-[#FAF7F2]/50 rounded-xl border border-dashed border-[#E2E6EE]">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h2 className="  text-base font-bold text-[#001244]">
              No Reseller Orders Found
            </h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              You haven't placed any orders matching this margin status filter.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 py-2 px-5 rounded-lg bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
            >
              <span>Explore Silks to Resell</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Cards View (Hidden on Tablet/Desktop) */}
            <div className="divide-y divide-slate-100 md:hidden border border-[#E2E6EE] rounded-xl overflow-hidden">
              {filteredOrders.map((ord) => {
                const orderNo = ord.orderNo || ord._id;
                const wholesale =
                  ord.wholesaleTotal ??
                  ord.wholesalePrice ??
                  ord.pricing?.wholesaleTotal ??
                  ord.pricing?.orderTotal ??
                  ord.subtotal ??
                  0;
                const finalPrice =
                  ord.finalPrice ??
                  ord.pricing?.finalPrice ??
                  ord.reselling?.buyerAmount ??
                  ord.grandTotal ??
                  0;
                const margin =
                  ord.resellerMargin ??
                  ord.reselling?.marginTotal ??
                  (wholesale > 0 && finalPrice > wholesale ? finalPrice - wholesale : 0);
                const status =
                  ord.marginStatus || ord.reselling?.marginStatus || ord.resellerMarginStatus || 'EXPECTED';
                const dateStr = ord.createdAt
                  ? new Date(ord.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                  : 'Recent';

                return (
                  <div key={orderNo} className="p-3.5 space-y-2.5 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Link
                          to={`/account/orders/${orderNo}`}
                          className="font-mono font-bold text-xs text-[#001244] hover:underline flex items-center gap-1"
                        >
                          <span>{orderNo}</span>
                          <ExternalLink className="w-3 h-3 opacity-50" />
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-slate-400">{dateStr}</span>
                          <span className="text-[10px] text-slate-300">•</span>
                          <span className="text-[10px] text-slate-600 font-medium truncate max-w-[140px]">
                            {ord.shippingAddress?.name || 'Customer'}
                          </span>
                        </div>
                      </div>
                      {getMarginStatusChip(status)}
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2 px-2.5 bg-slate-50 rounded-lg text-center">
                      <div>
                        <span className="text-[9px] uppercase font-mono text-slate-400 block">Wholesale</span>
                        <span className="text-xs font-mono text-slate-600 font-medium">{formatPaise(wholesale)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-mono text-slate-400 block">Customer</span>
                        <span className="text-xs font-mono text-slate-900 font-semibold">{formatPaise(finalPrice)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-mono text-emerald-600 font-bold block">Margin</span>
                        <span className="text-xs font-mono text-emerald-700 font-bold">+{formatPaise(margin)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                        Status: <span className="text-slate-700">{ord.orderStatus || 'CONFIRMED'}</span>
                      </span>

                      <button
                        type="button"
                        onClick={(e) => handleDownloadInvoice(e, orderNo)}
                        disabled={downloadingOrderNo === orderNo}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#D4AF37] text-[#9A6700] hover:bg-[#FFE7A8]/20 text-[11px] font-semibold transition-colors shadow-2xs"
                        title="Download client retail invoice with your business branding"
                      >
                        {downloadingOrderNo === orderNo ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#001244]" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>Client Invoice</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (Hidden on Mobile) */}
            <div className="hidden md:block overflow-x-auto border border-[#E2E6EE] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Order Reference</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Wholesale Base</th>
                    <th className="py-3 px-4">Customer Final</th>
                    <th className="py-3 px-4">Your Margin</th>
                    <th className="py-3 px-4">Margin Clearance</th>
                    <th className="py-3 px-4">Consignment Status</th>
                    <th className="py-3 px-4 text-right">Forward to Client</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredOrders.map((ord) => {
                    const orderNo = ord.orderNo || ord._id;
                    const wholesale =
                      ord.wholesaleTotal ??
                      ord.wholesalePrice ??
                      ord.pricing?.wholesaleTotal ??
                      ord.pricing?.orderTotal ??
                      ord.subtotal ??
                      0;
                    const finalPrice =
                      ord.finalPrice ??
                      ord.pricing?.finalPrice ??
                      ord.reselling?.buyerAmount ??
                      ord.grandTotal ??
                      0;
                    const margin =
                      ord.resellerMargin ??
                      ord.reselling?.marginTotal ??
                      (wholesale > 0 && finalPrice > wholesale ? finalPrice - wholesale : 0);
                    const status =
                      ord.marginStatus || ord.reselling?.marginStatus || ord.resellerMarginStatus || 'EXPECTED';

                    return (
                      <tr key={orderNo} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#001244]">
                          <Link to={`/account/orders/${orderNo}`} className="hover:underline flex items-center gap-1">
                            <span>{orderNo}</span>
                            <ExternalLink className="w-3 h-3 opacity-50" />
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {ord.createdAt
                            ? new Date(ord.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                            : 'Recent'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium">
                          {ord.shippingAddress?.name || 'Customer'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {formatPaise(wholesale)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {formatPaise(finalPrice)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                          +{formatPaise(margin)}
                        </td>
                        <td className="py-3.5 px-4">
                          {getMarginStatusChip(status)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-[11px] font-semibold text-slate-600">
                            {ord.orderStatus || 'CONFIRMED'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => handleDownloadInvoice(e, orderNo)}
                            disabled={downloadingOrderNo === orderNo}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white border border-[#D4AF37] text-[#9A6700] hover:bg-[#FFE7A8]/20 text-[11px] font-semibold transition-colors shadow-xs"
                            title="Download client retail invoice with your business branding"
                          >
                            {downloadingOrderNo === orderNo ? (
                              <Loader2 className="w-3 h-3 animate-spin text-[#001244]" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>Client Invoice</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ResellerOrdersPage;

