import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button, Badge, Skeleton, formatPaise } from '@younora/shared-ui';
import {
  ShoppingBag,
  Layers,
  Users,
  Wallet,
  Plus,
  ShieldCheck,
  TrendingUp,
  FolderTree,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLES } from '@younora/shared-constants';
import { dashboardService } from '../services/dashboard.service';
import { catalogService } from '../services/catalog.service';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [audiences, setAudiences] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      setIsLoading(true);
      try {
        const [sumRes, audRes] = await Promise.all([
          dashboardService.getSummary({ period: '30d' }).catch(() => null),
          catalogService.listAudiences({ limit: 20 }).catch(() => null),
        ]);

        if (isMounted) {
          if (sumRes) setSummary(sumRes.data || sumRes);
          const rawAudiences = Array.isArray(audRes) ? audRes : audRes?.data || [];
          setAudiences(rawAudiences);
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

  // Compute live metrics or safe fallbacks
  const grossSales = summary?.sales?.grossSales ?? 0;
  const pipelineOrders =
    (summary?.pipeline?.CONFIRMED || 0) +
    (summary?.pipeline?.PACKED || 0) +
    (summary?.pipeline?.READY_TO_SHIP || 0) +
    (summary?.pipeline?.SHIPPED || 0);
  const lowStockCount = summary?.inventory?.lowStockCount ?? 0;
  const outOfStockCount = summary?.inventory?.outOfStockCount ?? 0;
  const resellerMargin = summary?.reselling?.totalResellerMargin ?? 0;

  const catalogAudiences = audiences.length > 0 ? audiences : (summary?.catalog?.audiences || []);
  const audiencesCount = summary?.catalog?.audiencesCount || catalogAudiences.length;
  const categoriesCount = summary?.catalog?.categoriesCount || 0;
  const productsCount = summary?.catalog?.productsCount || 0;

  const kpis = [
    {
      title: 'Gross Revenue',
      value: formatPaise(grossSales),
      subtitle: summary?.sales?.ordersCount ? `${summary.sales.ordersCount} orders placed` : 'Rule 7 Integer Paise',
      icon: TrendingUp,
    },
    {
      title: 'Fulfilment Pipeline',
      value: pipelineOrders,
      subtitle: pipelineOrders > 0 ? `${pipelineOrders} orders in progress` : '0 active orders',
      icon: ShoppingBag,
    },
    {
      title: 'Stock Availability',
      value: `${productsCount} Garments`,
      subtitle: outOfStockCount > 0 ? `${outOfStockCount} OOS, ${lowStockCount} low` : `${lowStockCount} low stock variants`,
      icon: Layers,
    },
    {
      title: 'Reseller Earnings',
      value: formatPaise(resellerMargin),
      subtitle: summary?.reselling?.pendingPayoutsCount ? `${summary.reselling.pendingPayoutsCount} payouts pending` : 'Affiliate programme',
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-serif font-bold text-[#001244] tracking-wide">
              Welcome back, {user?.name || 'Administrator'}
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#001244] text-white">
              {user?.role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Younora Luxury Haute Couture administrative command center &bull; Operational Indian Standard Time (IST)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/catalog/categories')}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#001244]"
          >
            <FolderTree className="h-4 w-4 mr-1.5 text-slate-500" />
            Taxonomy & Sizes
          </Button>

          <Button
            size="sm"
            onClick={() => navigate('/catalog/products/new')}
            className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold hover:brightness-105 shadow-sm shadow-[#D4AF37]/25"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            New Garment
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-7 w-36" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))
        ) : (
          kpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <div
                key={idx}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-[#D4AF37]/50 transition-colors"
              >
                <div className="flex items-center justify-between text-slate-500 mb-3">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]">
                    {kpi.title}
                  </span>
                  <div className="h-8 w-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-[#001244]">
                    <Icon className="h-4 w-4 text-[#D4AF37]" />
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-2xl font-serif font-bold text-[#001244] tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-slate-400 text-[11px] font-mono pt-1">
                    {kpi.subtitle}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* AUDIENCES & CATALOG ARCHITECTURE CARD */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-serif font-bold text-[#001244]">
                Catalog & Audience Architecture
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37]/15 text-[#B27D31] border border-[#D4AF37]/30">
                {audiencesCount} Audiences Configured
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Live demographic classifications, category hierarchy, and active garment catalog inventory.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
            <span className="bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
              Categories: <strong className="text-[#001244]">{categoriesCount}</strong>
            </span>
            <span className="bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
              Garments: <strong className="text-[#001244]">{productsCount}</strong>
            </span>
          </div>
        </div>

        {/* Audiences List */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : catalogAudiences.length === 0 ? (
          <div className="py-8 px-4 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#001244]">No Audiences Configured Yet</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Create target demographics (e.g. Women, Men, Kids) to organize your haute couture catalog.
            </p>
            <Button
              size="sm"
              onClick={() => navigate('/catalog/categories')}
              className="mt-3 bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Configure First Audience
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {catalogAudiences.map((aud) => (
                <div
                  key={aud._id || aud.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-[#D4AF37]/60 hover:shadow-xs transition-all flex items-center justify-between"
                >
                  <div className="overflow-hidden">
                    <span className="font-semibold text-sm text-[#001244] block truncate">
                      {aud.name}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      /{aud.slug}
                    </span>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                    Active
                  </span>
                </div>
              ))}
            </div>

            {/* If catalog has audiences but no products yet, show guided onboarding */}
            {productsCount === 0 && (
              <div className="p-4 rounded-xl border border-[#D4AF37]/30 bg-[#FFFDF7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#B27D31] shrink-0 mt-0.5">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#001244]">
                      Next Step: Build Out Your Couture Collection
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Your audiences are live. Now create garment categories (e.g. Sarees, Lehengas) and populate your multi-variant garment matrix.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link to="/catalog/categories">
                    <Button variant="outline" size="sm" className="bg-white text-xs border-slate-300">
                      Add Categories
                    </Button>
                  </Link>
                  <Link to="/catalog/products/new">
                    <Button size="sm" className="bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] text-xs font-semibold">
                      New Garment
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Action Matrix & System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core Operational Shortcuts */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-serif font-bold text-[#001244]">
              Operational Shortcuts
            </h2>
            <span className="text-xs text-slate-400">Quick Navigation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/orders"
              className="p-4 rounded-xl border border-slate-200 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-[#001244] group-hover:text-[#B27D31] transition-colors">
                  Process Orders
                </span>
                <ShoppingBag className="h-4 w-4 text-slate-400 group-hover:text-[#001244]" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Review confirmed orders and dispatch shipments</p>
            </Link>

            <Link
              to="/inventory/batches"
              className="p-4 rounded-xl border border-slate-200 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-[#001244] group-hover:text-[#B27D31] transition-colors">
                  Receive New Batch
                </span>
                <Layers className="h-4 w-4 text-slate-400 group-hover:text-[#001244]" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Log supplier lot intake with FIFO allocation</p>
            </Link>

            <Link
              to="/resellers"
              className="p-4 rounded-xl border border-slate-200 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-[#001244] group-hover:text-[#B27D31] transition-colors">
                  Approve Resellers
                </span>
                <Users className="h-4 w-4 text-slate-400 group-hover:text-[#001244]" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Verify KYC submissions and affiliate margins</p>
            </Link>

            <Link
              to="/catalog/products"
              className="p-4 rounded-xl border border-slate-200 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-[#001244] group-hover:text-[#B27D31] transition-colors">
                  Garment Catalog & Matrix
                </span>
                <Sparkles className="h-4 w-4 text-slate-400 group-hover:text-[#001244]" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Manage luxury garments, variants, and stock</p>
            </Link>
          </div>
        </div>

        {/* Security & System Info Card */}
        <div className="bg-[#000D2E] text-white p-6 rounded-xl border border-[#071B4C] shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Architecture
            </div>

            <h3 className="text-lg font-serif font-bold text-white tracking-wide">
              Haute Couture Integrity
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed font-light">
              Younora executes atomic database transactions for orders, FIFO batch allocation, and reseller wallet reconciliation.
            </p>

            <div className="space-y-2 pt-2 text-xs text-slate-300 font-mono">
              <div className="flex justify-between border-b border-[#071B4C] pb-1">
                <span>Timezone:</span>
                <span className="text-[#D4AF37]">Asia/Kolkata (IST)</span>
              </div>
              <div className="flex justify-between border-b border-[#071B4C] pb-1">
                <span>Rule 7 Currency:</span>
                <span className="text-[#D4AF37]">Integer Paise</span>
              </div>
              <div className="flex justify-between border-b border-[#071B4C] pb-1">
                <span>Session:</span>
                <span className="text-[#D4AF37]">Active ({user?.email})</span>
              </div>
            </div>
          </div>

          <div className="pt-6">
            <Link to="/catalog/categories">
              <Button
                variant="primary"
                size="sm"
                className="w-full bg-gradient-to-r from-[#E5C05B] via-[#D4AF37] to-[#B27D31] text-[#001244] font-semibold"
              >
                Manage Full Taxonomy
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
