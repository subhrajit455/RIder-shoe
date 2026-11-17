import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Button,
  Skeleton,
  StatusChip,
  formatPaise,
  formatISTDate,
} from '@younora/shared-ui';
import {
  Shirt,
  ShoppingBag,
  Users,
  TrendingUp,
  AlertTriangle,
  Star,
  RotateCcw,
  Plus,
  ArrowRight,
  ExternalLink,
  Wallet,
} from 'lucide-react';
import { dashboardService } from '../services/dashboard.service';
import { orderService } from '../services/order.service';
import { inventoryService } from '../services/inventory.service';
import { customerService } from '../services/customer.service';
import { reviewService } from '../services/review.service';
import { returnService } from '../services/return.service';

/**
 * Green-Tree Style Executive Dashboard (Plan §6.2).
 * Displays 4 primary clickable metric cards: Products · Orders · Customers · Revenue,
 * followed by Recent Orders, Low Stock Alerts, Pending Reviews, and Open Returns.
 */
export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [customersCount, setCustomersCount] = useState(0);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);
  const [openReturnsCount, setOpenReturnsCount] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setIsLoading(true);
      try {
        const [
          sumRes,
          ordersRes,
          lowStockRes,
          custRes,
          reviewsRes,
          returnsRes,
        ] = await Promise.all([
          dashboardService.getSummary({ period: '30d' }).catch(() => null),
          orderService.listOrders({ limit: 5 }).catch(() => ({ data: [] })),
          inventoryService.listLowStock({ limit: 5 }).catch(() => ({ data: [] })),
          customerService.listCustomers({ limit: 1 }).catch(() => ({ meta: { total: 0 } })),
          reviewService.listReviews({ status: 'PENDING', limit: 1 }).catch(() => ({ meta: { total: 0 } })),
          returnService.listReturns({ limit: 1 }).catch(() => ({ meta: { total: 0 } })),
        ]);

        if (isMounted) {
          if (sumRes) setSummary(sumRes.data || sumRes);

          // Recent orders list: exclude online orders where payment is not successful
          const rawOrders = ordersRes?.data?.orders || ordersRes?.data || ordersRes?.orders || [];
          const validOrders = (Array.isArray(rawOrders) ? rawOrders : []).filter((ord) => {
            const isOnline = ord.payment?.method === 'ONLINE' || ord.paymentMethod === 'ONLINE';
            if (isOnline) {
              const pStatus = ord.payment?.status || ord.paymentStatus;
              return pStatus === 'PAID' || ord.status === 'CONFIRMED' || ord.status === 'PROCESSING' || ord.status === 'SHIPPED' || ord.status === 'DELIVERED';
            }
            return true;
          });
          setRecentOrders(validOrders.slice(0, 5));

          // Low stock items list
          const rawLowStock = lowStockRes?.data?.items || lowStockRes?.data || [];
          setLowStockItems(Array.isArray(rawLowStock) ? rawLowStock.slice(0, 5) : []);

          // Customers total
          const custTotal = custRes?.meta?.total ?? custRes?.data?.total ?? 0;
          setCustomersCount(custTotal);

          // Pending reviews & returns
          const revTotal = reviewsRes?.meta?.total ?? reviewsRes?.data?.total ?? sumRes?.data?.moderation?.pendingReviewsCount ?? 0;
          setPendingReviewsCount(revTotal);

          const retTotal = returnsRes?.meta?.total ?? returnsRes?.data?.total ?? sumRes?.data?.returnsCount ?? 0;
          setOpenReturnsCount(retTotal);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Derived KPI metrics
  const grossRevenue = summary?.sales?.grossSales ?? 0;
  const productsCount = summary?.catalog?.productsCount ?? 0;
  const ordersCount = summary?.sales?.ordersCount ?? 0;

  // 4 Primary Clickable Metric Cards per Plan §6.2
  const primaryCards = [
    {
      title: 'Products',
      value: productsCount.toLocaleString('en-IN'),
      subtitle: 'View garment catalog',
      path: '/catalog/products',
      icon: Shirt,
      color: 'text-amber-700 bg-amber-50 border-amber-200',
    },
    {
      title: 'Orders',
      value: ordersCount.toLocaleString('en-IN'),
      subtitle: 'Manage client orders',
      path: '/orders',
      icon: ShoppingBag,
      color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    {
      title: 'Customers',
      value: customersCount.toLocaleString('en-IN'),
      subtitle: 'Registered client registry',
      path: '/customers',
      icon: Users,
      color: 'text-blue-700 bg-blue-50 border-blue-200',
    },
    {
      title: 'Revenue',
      value: formatPaise(grossRevenue),
      subtitle: 'Last 30 days gross sales',
      path: '/reports',
      icon: TrendingUp,
      color: 'text-purple-700 bg-purple-50 border-purple-200',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E7DCC8] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1A100B]">
              Welcome back, {user?.name || 'Administrator'}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Younora Luxury Fashion operational command center &bull; Real-time store activity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            size="sm"
            onClick={() => navigate('/orders/new')}
            className="bg-white border border-[#E7DCC8] text-[#1A100B] hover:bg-[#F8F1E4] shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5 text-[#B07D2A]" />
            Create Order
          </Button>

          <Button
            size="sm"
            onClick={() => navigate('/catalog/products/new')}
            className="bg-gradient-to-r from-[#F2CF85] via-[#D9A441] to-[#B07D2A] text-[#1A100B] font-semibold hover:brightness-105 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Product
          </Button>
        </div>
      </div>

      {/* 4 Clickable Metric Cards (Green-Tree Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white p-5 rounded-sm border border-[#E7DCC8] shadow-xs space-y-3"
              >
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-3 w-28" />
              </div>
            ))
          : primaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  onClick={() => navigate(card.path)}
                  className="group relative cursor-pointer bg-white p-5 rounded-sm border border-[#E7DCC8] shadow-xs hover:border-[#D9A441] hover:shadow-md transition-all duration-200"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {card.title}
                    </span>
                    <div className="h-9 w-9 rounded-full bg-[#F8F1E4] border border-[#E7DCC8] flex items-center justify-center text-[#B07D2A] group-hover:bg-[#FFF4D6] transition-colors">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-2xl sm:text-3xl font-serif font-bold text-[#1A100B] tabular-nums">
                      {card.value}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-400 group-hover:text-slate-600 transition-colors">
                        {card.subtitle}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#B07D2A] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Main Content Grid: Recent Orders (Left) + Quick Panels (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left Column: Recent Orders (Takes 2 Cols on lg) */}
        <div className="lg:col-span-2 bg-white rounded-sm border border-[#E7DCC8] shadow-xs">
          <div className="flex items-center justify-between p-5 border-b border-[#E7DCC8]/60">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#1A100B]">
                Recent Orders
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest customer orders across website and admin desk
              </p>
            </div>
            <Link
              to="/orders"
              className="text-xs font-semibold text-[#B07D2A] hover:text-[#D9A441] flex items-center gap-1 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No recent orders placed yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F1E4]/50 border-b border-[#E7DCC8]/60 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Order No</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((ord) => (
                    <tr
                      key={ord._id || ord.orderNo}
                      className="hover:bg-[#F8F1E4]/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-[#1A100B]">
                        {ord.orderNo}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {ord.customer?.name || ord.shippingAddress?.fullName || 'Client'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                        {ord.createdAt ? formatISTDate(ord.createdAt) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {ord.items?.length || 1} pcs
                      </td>
                      <td className="py-3 px-4 font-serif font-bold text-[#1A100B]">
                        {formatPaise(ord.pricing?.grandTotal ?? ord.pricing?.total ?? 0)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusChip status={ord.status} size="sm" />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          to={`/orders/${ord.orderNo}`}
                          className="inline-flex items-center text-[#B07D2A] hover:text-[#D9A441] font-medium"
                        >
                          <span className="mr-0.5">View</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right Column: Low Stock Alerts + Reviews & Returns */}
        <div className="space-y-6">
          {/* Low Stock Panel (Top 5) */}
          <div className="bg-white rounded-sm border border-[#E7DCC8] shadow-xs">
            <div className="flex items-center justify-between p-4 border-b border-[#E7DCC8]/60">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#D98E04]" />
                <h3 className="font-serif text-sm font-bold text-[#1A100B]">
                  Low Stock Alerts
                </h3>
              </div>
              <Link
                to="/catalog/products"
                className="text-[11px] font-semibold text-[#B07D2A] hover:text-[#D9A441]"
              >
                View Inventory
              </Link>
            </div>

            <div className="p-4">
              {isLoading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : lowStockItems.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  All inventory stock levels are healthy.
                </p>
              ) : (
                <div className="space-y-3">
                  {lowStockItems.map((item, idx) => (
                    <div
                      key={item._id || idx}
                      className="flex items-center justify-between p-2.5 rounded-sm bg-[#F8F1E4]/40 border border-[#E7DCC8]/60 text-xs"
                    >
                      <div className="truncate pr-2">
                        <p className="font-medium text-[#1A100B] truncate">
                          {item.productName || item.product?.title || 'Garment'}
                        </p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          SKU: {item.sku || item.batchNo || '—'}
                        </p>
                      </div>
                      <span className="shrink-0 font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px]">
                        {item.stock ?? item.quantity ?? 0} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Cards: Reviews, Returns & Resellers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {/* Reviews Card */}
            <div
              onClick={() => navigate('/reviews')}
              className="cursor-pointer bg-white p-4 rounded-sm border border-[#E7DCC8] shadow-xs hover:border-[#D9A441] transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <Star className="h-4 w-4 text-[#D9A441]" />
                <span className="text-[10px] font-bold uppercase text-slate-400">Reviews</span>
              </div>
              <p className="text-xl font-serif font-bold text-[#1A100B]">
                {pendingReviewsCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Pending moderation</p>
            </div>

            {/* Returns Card */}
            <div
              onClick={() => navigate('/returns')}
              className="cursor-pointer bg-white p-4 rounded-sm border border-[#E7DCC8] shadow-xs hover:border-[#D9A441] transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <RotateCcw className="h-4 w-4 text-[#E8731A]" />
                <span className="text-[10px] font-bold uppercase text-slate-400">Returns</span>
              </div>
              <p className="text-xl font-serif font-bold text-[#1A100B]">
                {openReturnsCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Open returns</p>
            </div>

            {/* Resellers Card */}
            <div
              onClick={() => navigate('/resellers')}
              className="cursor-pointer bg-white p-4 rounded-sm border border-[#E7DCC8] shadow-xs hover:border-[#D9A441] transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <Wallet className="h-4 w-4 text-[#B07D2A]" />
                <span className="text-[10px] font-bold uppercase text-slate-400">Resellers</span>
              </div>
              <p className="text-xl font-serif font-bold text-[#1A100B]">
                {summary?.reselling?.ordersCount ?? 0}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {summary?.reselling?.pendingPayoutsCount
                  ? `${summary.reselling.pendingPayoutsCount} pending payouts`
                  : 'Manage partner hub'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
