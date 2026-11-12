import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Button, Badge, formatPaise } from '@younora/shared-ui';
import {
  ShoppingBag,
  Layers,
  Users,
  Wallet,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROLES } from '@younora/shared-constants';

export function Dashboard() {
  const { user } = useAuth();

  // Demonstration KPIs strictly adhering to Rule 7 (Integer paise)
  const kpis = [
    {
      title: 'Gross Revenue (Month)',
      paise: 245000000, // ₹24,50,000.00
      change: '+14.2%',
      isPositive: true,
      icon: TrendingUp,
      subtitle: 'Rule 7 Integer Paise',
    },
    {
      title: 'Active Orders',
      count: 42,
      change: '+8 today',
      isPositive: true,
      icon: ShoppingBag,
      subtitle: 'Fulfilment pipeline',
    },
    {
      title: 'Active Batches',
      count: 18,
      change: '100% Parity',
      isPositive: true,
      icon: Layers,
      subtitle: 'FIFO stock lineage',
    },
    {
      title: 'Reseller Earnings',
      paise: 18450000, // ₹1,84,500.00
      change: '6 Pending',
      isPositive: false,
      icon: Wallet,
      subtitle: 'Approved affiliates',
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
            <Badge variant="navy">
              {user?.role === ROLES.SUPER_ADMIN ? 'Super Admin' : 'Staff'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Younora Luxury Haute Couture administrative command center &bull; Operational Indian Standard Time (IST)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/inventory/batches">
            <Button variant="secondary" size="sm" leftIcon={Layers}>
              Batch Search
            </Button>
          </Link>
          <Link to="/catalog/products">
            <Button variant="primary" size="sm" leftIcon={Plus}>
              Catalog Matrix
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="bg-white p-5 rounded-sm border border-slate-200 shadow-xs hover:border-[#D4AF37]/50 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-500 mb-3">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#001244]">
                  {kpi.title}
                </span>
                <div className="h-8 w-8 rounded-sm bg-slate-50 border border-slate-200 flex items-center justify-center text-[#001244]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-2xl font-serif font-bold text-[#001244] tabular-nums">
                  {kpi.paise !== undefined ? formatPaise(kpi.paise) : kpi.count}
                </p>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-400 text-[11px] font-mono">{kpi.subtitle}</span>
                  <span className="inline-flex items-center font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[11px]">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    {kpi.change}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Action Matrix & System Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core Operational Shortcuts */}
        <div className="lg:col-span-2 bg-white p-6 rounded-sm border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-serif font-bold text-[#001244]">
              Operational Shortcuts
            </h2>
            <span className="text-xs text-slate-400">Quick Navigation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/orders"
              className="p-4 rounded-sm border border-slate-100 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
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
              className="p-4 rounded-sm border border-slate-100 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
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
              className="p-4 rounded-sm border border-slate-100 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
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
              to="/staff"
              className="p-4 rounded-sm border border-slate-100 hover:border-[#D4AF37] hover:bg-slate-50/50 transition-colors block group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-[#001244] group-hover:text-[#B27D31] transition-colors">
                  Staff RBAC Security
                </span>
                <ShieldCheck className="h-4 w-4 text-slate-400 group-hover:text-[#001244]" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Manage staff roles, permissions, and audit logs</p>
            </Link>
          </div>
        </div>

        {/* Security & System Info Card */}
        <div className="bg-[#000D2E] text-white p-6 rounded-sm border border-[#071B4C] shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB] text-xs font-semibold uppercase tracking-wider">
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
                <span>Auth Session:</span>
                <span className="text-[#D4AF37]">Rotating JWT 15m/7d</span>
              </div>
            </div>
          </div>

          <div className="pt-6">
            <Link to="/design">
              <Button
                variant="primary"
                size="sm"
                className="w-full"
              >
                View Design System Showcase
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

