import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import {
  Briefcase,
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Settings,
  HelpCircle,
  Copy,
  Check,
  ShieldCheck,
  Clock,
  AlertCircle,
  ArrowRight,
  X,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function ResellerLayout() {
  const { customer, isAuthenticated, isReseller } = useCustomerAuth();
  const location = useLocation();
  const toast = useToast();

  const [resellerProfile, setResellerProfile] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [isResellerProgrammeEnabled, setIsResellerProgrammeEnabled] = useState(true);

  useEffect(() => {
    if (typeof storefrontService?.getSettings === 'function') {
      storefrontService.getSettings()
        .then((res) => {
          const s = res?.data || res || {};
          const enabled = Boolean(s?.features?.reseller ?? s?.reselling?.enabled);
          setIsResellerProgrammeEnabled(enabled);
        })
        .catch(() => setIsResellerProgrammeEnabled(false));
    }
  }, []);

  useEffect(() => {
    async function fetchReseller() {
      if (isAuthenticated) {
        try {
          const res = await storefrontService.getResellerProfile();
          setResellerProfile(res?.data || res);
        } catch {
          // May not be active reseller yet
        }
      }
    }
    fetchReseller();
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isResellerProgrammeEnabled) {
    return (
      <div className="min-h-[60vh] bg-[#FAF7F2] py-16 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-lg border border-[#E2E6EE] p-8 text-center shadow-xs">
          <Briefcase className="w-12 h-12 text-[#9A6700] mx-auto mb-4" />
          <h2 className="font-serif text-xl font-bold text-[#001244] mb-2">
            Programme Inactive
          </h2>
          <p className="text-xs text-slate-500 mb-6 leading-relaxed">
            The Younora Atelier Reseller Programme is currently inactive or under scheduled review. Please check back later or consult concierge support.
          </p>
          <Link
            to="/account"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
          >
            <span>Return to Account</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
          </Link>
        </div>
      </div>
    );
  }

  const copyResellerCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success('Reseller code copied to clipboard');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const navLinks = [
    { label: 'Overview & KPIs', path: '/reseller', icon: LayoutDashboard, end: true },
    { label: 'Reseller Orders', path: '/reseller/orders', icon: ShoppingBag },
    { label: 'Wallet & Payouts', path: '/reseller/wallet', icon: Wallet },
    { label: 'Onboarding & KYC', path: '/reseller/activate', icon: Settings },
  ];

  const resellerCode = resellerProfile?.resellerCode || customer?.resellerCode || '';
  const businessName = resellerProfile?.businessName || customer?.resellerBusinessName || customer?.name;
  const isApproved = isReseller || resellerProfile?.status === 'APPROVED';

  return (
    <div className="min-h-screen bg-[#FAF7F2] pt-4 pb-24 sm:py-10">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        {/* Reseller Header Banner */}
        <div className="bg-[#001244] text-white rounded-xl sm:rounded-2xl p-4 sm:p-8 shadow-sm mb-4 sm:mb-8 relative overflow-hidden border border-[#D4AF37]/30">
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-[#D4AF37]/10 to-transparent rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 relative z-10">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2">
                <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-bold tracking-wider uppercase bg-[#D4AF37]/20 text-[#FFE7A8] border border-[#D4AF37]/40">
                  <Briefcase className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#D4AF37]" />
                  Reseller Atelier Partner
                </span>
                {isApproved ? (
                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    ACTIVE PARTNER
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    ACTIVATION REQUIRED
                  </span>
                )}
              </div>

              <h1 className="font-serif text-xl sm:text-3xl font-bold text-[#FAF7F2] capitalize">
                {businessName}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                Set customer retail margins, forward white-labeled luxury invoices, and track your cleared commissions.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
              {resellerCode && (
                <div className="flex-1 sm:flex-initial bg-white/10 backdrop-blur-xs px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg border border-white/20 flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
                  <div>
                    <span className="text-[9px] sm:text-[10px] font-mono uppercase text-[#FFE7A8] block">
                      Reseller Code
                    </span>
                    <span className="font-mono font-bold text-xs sm:text-sm text-white tracking-wider sm:tracking-widest">
                      {resellerCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyResellerCode(resellerCode)}
                    className="p-1 sm:p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white transition-colors"
                    title="Copy Code"
                    aria-label="Copy reseller code"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowFaqModal(true)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-2.5 text-[11px] sm:text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Rules & Policies</span>
              </button>
            </div>
          </div>

          {/* Navigation Bar inside Header */}
          <div className="mt-4 sm:mt-8 pt-3.5 sm:pt-6 border-t border-white/10 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth pb-0.5">
            {navLinks.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.path}
                  to={tab.path}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#D4AF37] text-[#001244] shadow-xs font-bold'
                        : 'text-slate-200 hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Warning if not approved yet */}
        {!isApproved && location.pathname !== '/reseller/activate' && (
          <div className="mb-4 sm:mb-8 p-3.5 sm:p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <h3 className="text-xs font-bold text-amber-900">
                  Reseller Account Activation Pending
                </h3>
                <p className="text-xs text-amber-700 mt-0.5">
                  Complete your business name and payout bank/UPI setup to unlock wholesale reseller margins and payouts.
                </p>
              </div>
            </div>
            <Link
              to="/reseller/activate"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <span>Activate Reseller Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Child Page Outlet */}
        <Outlet />

        {/* Rules & FAQ Modal */}
        {showFaqModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xl max-w-2xl w-full p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-[#9A6700]" />
                  <h3 className="font-serif text-lg font-bold text-[#001244]">
                    Younora Reseller Rules & FAQ
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFaqModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
                <div className="p-3.5 rounded bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 mb-1">
                    <Clock className="w-4 h-4 text-[#9A6700]" />
                    1. 7-Day Hold Period Policy
                  </h4>
                  <p>
                    When an order is successfully delivered to your end customer, your margin moves from <strong>EXPECTED</strong> to <strong>PENDING</strong>. It is held for 7 calendar days to accommodate our luxury return and exchange inspection window. Once 7 days lapse without return, it automatically credits into your <strong>AVAILABLE</strong> wallet balance.
                  </p>
                </div>

                <div className="p-3.5 rounded bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 mb-1">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    2. Return & Reversal Protocol
                  </h4>
                  <p>
                    If the customer initiates a return within the 7-day period and the return is accepted, the pending margin is <strong>REVERSED</strong>. If an order was COD and refused at the door (RTO), no commission is earned.
                  </p>
                </div>

                <div className="p-3.5 rounded bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 mb-1">
                    <Wallet className="w-4 h-4 text-emerald-600" />
                    3. Minimum Payout & Payout Schedule
                  </h4>
                  <p>
                    The minimum withdrawal threshold is <strong>₹500 (50,000 paise)</strong>. Payouts are transferred directly to your verified bank account or UPI handle within 2 business days following your request.
                  </p>
                </div>

                <div className="p-3.5 rounded bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    4. White-Labeled Customer Invoices
                  </h4>
                  <p>
                    You can download the <strong>Retail Reselling Invoice</strong> from your Reseller Orders desk. This invoice lists your business name as the seller and displays only your final collection price, keeping Younora wholesale pricing completely confidential from your customer.
                  </p>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 text-right">
                <button
                  type="button"
                  onClick={() => setShowFaqModal(false)}
                  className="px-5 py-2 rounded bg-[#001244] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#001b66] transition-colors"
                >
                  I Understand
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ResellerLayout;

