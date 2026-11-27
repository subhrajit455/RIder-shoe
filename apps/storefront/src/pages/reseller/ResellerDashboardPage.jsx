import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Clock,
  TrendingUp,
  ArrowRight,
  ShoppingBag,
  Download,
  Loader2,
  Sparkles,
  Share2,
} from 'lucide-react';
import { storefrontService } from '../../services/storefront.service';
import { formatPaise, useToast } from '@younora/shared-ui';

export function ResellerDashboardPage() {
  const [wallet, setWallet] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [holdDays, setHoldDays] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    async function loadDashboard() {
      try {
        setIsLoading(true);
        const [walletRes, ordersRes, settingsRes] = await Promise.all([
          Promise.resolve(storefrontService.getResellerWallet?.()).catch(() => null),
          Promise.resolve(storefrontService.getResellerOrders?.({ limit: 5 })).catch(() => null),
          Promise.resolve(storefrontService.getResellerSettings?.()).catch(() => null),
        ]);

        if (walletRes) {
          setWallet(walletRes?.data || walletRes);
        }
        if (ordersRes) {
          const ordList = ordersRes?.data || ordersRes?.orders || ordersRes || [];
          setRecentOrders(Array.isArray(ordList) ? ordList : []);
        }
        const s = settingsRes?.data || settingsRes;
        if (s && typeof s === 'object' && s.holdDays !== undefined) {
          setHoldDays(s.holdDays);
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const handleDownloadInvoice = async (e, orderNo) => {
    e.preventDefault();
    try {
      const res = await storefrontService.downloadInvoice(orderNo, 'RESELLING');
      const blob = new Blob([res.data || res], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Retail_Invoice_${orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      toast.success(`Customer retail invoice downloaded for ${orderNo}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Invoice not yet generated');
    }
  };

  const rawBalances = wallet?.balances || {};
  const balances = {
    expectedMargin: rawBalances.expectedMargin ?? rawBalances.expectedBalance ?? 0,
    availableBalance: rawBalances.availableBalance ?? 0,
    withdrawableBalance: rawBalances.withdrawableBalance ?? rawBalances.availableBalance ?? 0,
    pendingBalance: rawBalances.pendingBalance ?? 0,
    totalEarned: rawBalances.lifetimeEarnings ?? rawBalances.totalEarned ?? 0,
    totalWithdrawn: rawBalances.totalPaidOut ?? rawBalances.totalWithdrawn ?? 0,
  };

  const getMarginStatusChip = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800">
            AVAILABLE
          </span>
        );
      case 'PENDING':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 text-amber-800">
            HOLD (7-DAYS)
          </span>
        );
      case 'EXPECTED':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-100 text-blue-800">
            EXPECTED
          </span>
        );
      case 'PAID':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-100 text-purple-800">
            PAID OUT
          </span>
        );
      case 'REVERSED':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-100 text-rose-800">
            REVERSED
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-800">
            {status || 'PENDING'}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs text-slate-500 bg-white rounded-lg border border-[#E2E6EE] shadow-xs">
        <Loader2 className="w-8 h-8 text-[#001244] animate-spin mx-auto mb-3" />
        Calculating reseller metrics & commissions...
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-8">
      {/* 5 Primary Financial KPI Cards (2x3 Grid on Mobile, 5 Columns on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        {/* Expected Margin (In Transit) */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Expected Margin
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-blue-50 text-blue-600 shrink-0">
                <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-blue-700 truncate">
              {formatPaise(balances.expectedMargin)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Orders awaiting delivery
          </p>
        </div>

        {/* Pending Hold */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Pending Margin
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-amber-50 text-amber-600 shrink-0">
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-amber-700 truncate">
              {formatPaise(balances.pendingBalance)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            {holdDays}-day return hold
          </p>
        </div>

        {/* Available Payout */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Available Payout
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-emerald-50 text-emerald-600 shrink-0">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-emerald-700 truncate">
              {formatPaise(balances.withdrawableBalance)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Instant bank/UPI withdrawal
          </p>
        </div>

        {/* Total Margin Earned */}
        <div className="bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Total Margin Earned
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-indigo-50 text-indigo-600 shrink-0">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-[#001244] truncate">
              {formatPaise(balances.totalEarned)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Cumulative earned commissions
          </p>
        </div>

        {/* Total Withdrawn */}
        <div className="col-span-2 lg:col-span-1 bg-white rounded-xl border border-[#E2E6EE] p-3 sm:p-5 shadow-2xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold truncate">
                Total Withdrawn
              </span>
              <div className="p-1.5 sm:p-2 rounded-full bg-purple-50 text-purple-600 shrink-0">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="font-mono font-bold text-lg sm:text-2xl text-slate-800 truncate">
              {formatPaise(balances.totalWithdrawn)}
            </div>
          </div>
          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 sm:mt-2 line-clamp-1">
            Settled bank/UPI payouts
          </p>
        </div>
      </div>

      {/* Action Quick Bar */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] p-4 sm:p-6 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="  text-sm sm:text-base font-bold text-[#001244]">
            Sell Luxury Silks with Your Margin
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
            Browse our artisanal catalog, select garments, and use the Reselling Sheet to set your customer price.
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <Link
            to="/reseller/wallet"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg border border-slate-300 text-[11px] sm:text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5 text-slate-500" />
            <span>Wallet & Payouts</span>
          </Link>
          <Link
            to="/products"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg bg-[#001244] hover:bg-[#001b66] text-white text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs whitespace-nowrap"
          >
            <span>Browse Silks</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
          </Link>
        </div>
      </div>

      {/* Recent Reseller Orders Card & Table */}
      <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="  text-sm sm:text-base font-bold text-[#001244] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#9A6700]" />
              <span>Recent Reseller Consignments</span>
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Orders placed under your business name with margin protection.
            </p>
          </div>
          <Link
            to="/reseller/orders"
            className="text-[11px] sm:text-xs font-semibold text-[#001244] hover:text-[#9A6700] hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="text-center py-10 sm:py-12 px-4 text-xs text-slate-500">
            No reseller orders placed yet. When you place orders on behalf of your customers, they will appear here.
          </div>
        ) : (
          <>
            {/* Mobile Cards View (Hidden on Tablet/Desktop) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {recentOrders.map((ord) => {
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
                const dateStr = ord.createdAt
                  ? new Date(ord.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })
                  : 'Recent';

                return (
                  <div key={orderNo} className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Link
                          to={`/account/orders/${orderNo}`}
                          className="font-mono font-bold text-xs text-[#001244] hover:underline"
                        >
                          {orderNo}
                        </Link>
                        <span className="text-[10px] text-slate-400 block">{dateStr}</span>
                      </div>
                      {getMarginStatusChip(ord.marginStatus || ord.reselling?.marginStatus || ord.resellerMarginStatus)}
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
                        <span className="text-[9px] uppercase font-mono text-emerald-600 font-bold block">Your Margin</span>
                        <span className="text-xs font-mono text-emerald-700 font-bold">+{formatPaise(margin)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <Link
                        to={`/account/orders/${orderNo}`}
                        className="text-[11px] text-[#001244] font-medium hover:underline inline-flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                      </Link>

                      <button
                        type="button"
                        onClick={(e) => handleDownloadInvoice(e, orderNo)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-medium transition-colors"
                        title="Download customer retail invoice"
                      >
                        <Download className="w-3 h-3 text-slate-500" />
                        <span>Retail PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (Hidden on Mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Order Reference</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Wholesale Base</th>
                    <th className="py-3 px-4">Customer Final</th>
                    <th className="py-3 px-4">Your Margin</th>
                    <th className="py-3 px-4">Margin Status</th>
                    <th className="py-3 px-4 text-right">Retail Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((ord) => {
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

                    return (
                      <tr key={orderNo} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#001244]">
                          <Link to={`/account/orders/${orderNo}`} className="hover:underline">
                            {orderNo}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {ord.createdAt
                            ? new Date(ord.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })
                            : 'Recent'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {formatPaise(wholesale)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                          {formatPaise(finalPrice)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                          +{formatPaise(margin)}
                        </td>
                        <td className="py-3.5 px-4">
                          {getMarginStatusChip(ord.marginStatus || ord.reselling?.marginStatus || ord.resellerMarginStatus)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => handleDownloadInvoice(e, orderNo)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-medium transition-colors"
                            title="Download invoice with your business name to forward to client"
                          >
                            <Download className="w-3 h-3 text-slate-500" />
                            <span>PDF</span>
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

export default ResellerDashboardPage;

