import React, { useState, useEffect } from 'react';
import { NavLink, Link, Outlet, Navigate, useLocation } from 'react-router-dom';
import {
  User,
  MapPin,
  Package,
  Heart,
  Briefcase,
  Bell,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { storefrontService } from '../../services/storefront.service';
import { useToast } from '@younora/shared-ui';

export function AccountLayout() {
  const { customer, isAuthenticated, isReseller, logout } = useCustomerAuth();
  const location = useLocation();
  const toast = useToast();
  const [isResellerProgrammeEnabled, setIsResellerProgrammeEnabled] = useState(false);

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

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const handleLogout = async () => {
    try {
      await logout();
      toast.info('You have safely signed out.');
    } catch {
      toast.error('Failed to log out');
    }
  };

  const navItems = [
    { label: 'My Profile', path: '/account', icon: User, end: true },
    { label: 'Saved Addresses', path: '/account/addresses', icon: MapPin },
    { label: 'My Orders & Tracking', path: '/account/orders', icon: Package },
    { label: 'Saved Wishlist', path: '/account/wishlist', icon: Heart },
    { label: 'In-App Notifications', path: '/account/notifications', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-4 sm:py-10">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        {/* User Atelier Header Banner */}
        <div className="bg-white rounded-xl sm:rounded-lg border border-[#E2E6EE] p-4 sm:p-6 lg:p-8 shadow-xs mb-4 sm:mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#001244] via-[#D4AF37] to-[#001244]" />

          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-[#001244] text-[#D4AF37] flex items-center justify-center   text-lg sm:text-xl font-bold border-2 border-[#D4AF37]/50 shadow-xs shrink-0">
              {customer?.name ? customer.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="  text-lg sm:text-2xl font-bold text-[#001244] truncate">
                  {customer?.name || 'Valued Client'}
                </h1>
                {isReseller ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-bold tracking-wider uppercase bg-[#FFE7A8] text-[#9A6700] border border-[#D4AF37]/40 shrink-0">
                    <Briefcase className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    Verified Reseller
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono uppercase bg-slate-100 text-slate-700 shrink-0">
                    <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#D4AF37]" />
                    Atelier Member
                  </span>
                )}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-0.5">
                <span className="truncate max-w-[210px] sm:max-w-none">{customer?.email}</span>
                {customer?.phone && (
                  <>
                    <span className="text-slate-300 hidden sm:inline">&bull;</span>
                    <span className="shrink-0 font-mono text-[10.5px] sm:text-xs text-slate-500">+91 {customer.phone}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-3 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            {isResellerProgrammeEnabled && (
              <NavLink
                to={isReseller ? '/reseller' : '/reseller/activate'}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded border transition-colors ${isReseller
                    ? 'border-[#D4AF37] text-[#9A6700] bg-[#FAF7F2] sm:bg-white hover:bg-[#FFE7A8]/20'
                    : 'border-[#D4AF37] text-[#001244] bg-[#FFE7A8] hover:bg-[#f6d78a]'
                  }`}
              >
                {isReseller ? (
                  <Briefcase className="w-3.5 h-3.5 text-[#9A6700] shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#9A6700] shrink-0" />
                )}
                <span className="truncate">{isReseller ? 'Reseller Hub' : 'Apply as Reseller'}</span>
              </NavLink>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ${
                !isResellerProgrammeEnabled ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Sub-Navigation Tabs (Browser mobile/tablet only) */}
        <div className="ynr-account-mobile-tabs lg:hidden mb-4 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
          <div className="flex items-center gap-1.5 min-w-max pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${isActive
                      ? 'bg-[#001244] text-[#FFE7A8] border-[#001244] shadow-xs'
                      : 'bg-white text-slate-600 border-[#E2E6EE] hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            {isResellerProgrammeEnabled && (
              <NavLink
                to={isReseller ? '/reseller' : '/reseller/activate'}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border border-[#D4AF37]/50 bg-[#FFE7A8]/30 text-[#9A6700]"
              >
                <Briefcase className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{isReseller ? 'Reseller Hub' : 'Apply Reseller'}</span>
              </NavLink>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Account Master Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-8">
          {/* Left Side Navigation (Desktop Only) */}
          <aside className="hidden lg:block lg:col-span-1">
            <div className="bg-white rounded-lg border border-[#E2E6EE] shadow-xs overflow-hidden sticky top-24">
              <div className="p-4 bg-slate-50 border-b border-[#E2E6EE]">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
                  Atelier Navigation
                </span>
              </div>
              <nav className="p-2 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-colors ${isActive
                          ? 'bg-[#001244] text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-[#001244]'
                        }`
                      }
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </NavLink>
                  );
                })}

                {isResellerProgrammeEnabled && (
                  <div className="pt-2 my-2 border-t border-slate-100">
                    <NavLink
                      to={isReseller ? '/reseller' : '/reseller/activate'}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium text-[#9A6700] hover:bg-[#FFE7A8]/20 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Briefcase className="w-4 h-4 text-[#D4AF37]" />
                        <span>{isReseller ? 'Reseller Portal' : 'Apply as Reseller'}</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </NavLink>
                  </div>
                )}

                {/* Sidebar Sign Out / Logout Option */}
                <div className="pt-2 my-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <LogOut className="w-4 h-4 text-slate-400 group-hover:text-rose-500 transition-colors" />
                      <span>Sign Out</span>
                    </div>
                  </button>
                </div>
              </nav>

              {!isReseller && isResellerProgrammeEnabled && (
                <div className="m-3 p-3 bg-gradient-to-br from-[#FAF7F2] to-[#FFF9EE] border border-[#D4AF37]/50 rounded-md">
                  <div className="flex items-center gap-2 mb-1 text-[#9A6700] font-bold text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Become a Reseller</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-tight mb-2.5">
                    Earn wholesale margins with zero stock investment. Dispatch under your boutique name.
                  </p>
                  <NavLink
                    to="/reseller/activate"
                    className="block text-center py-1.5 bg-[#001244] text-[#FFE7A8] rounded text-[11px] font-bold uppercase tracking-wider hover:bg-[#001A5E] transition-colors"
                  >
                    1-Click Apply
                  </NavLink>
                </div>
              )}
            </div>
          </aside>

          {/* Right Main Page Outlet */}
          <main className="col-span-1 lg:col-span-3 space-y-4">
            {/* Android App Native Account Menu on /account index */}
            {location.pathname === '/account' && (
              <div className="android-app-only space-y-4">
                <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-xs overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAF7F2] border-b border-[#EDE8DF]">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#9A6700] font-bold">
                      My Activity
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className="flex items-center justify-between px-4 py-3.5 text-[#001244] font-medium hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 text-[#B27D31] shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {isResellerProgrammeEnabled && (
                  <div className="bg-white rounded-xl border border-[#E2E6EE] shadow-xs overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#FAF7F2] border-b border-[#EDE8DF]">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#9A6700] font-bold">
                        Reseller &amp; Earnings
                      </span>
                    </div>
                    <Link
                      to={isReseller ? '/reseller' : '/reseller/activate'}
                      className="flex items-center justify-between px-4 py-3.5 text-xs text-[#001244] font-semibold hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-3">
                        <Briefcase className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        <span>{isReseller ? 'Open Reseller Hub' : 'Become a Reseller'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  </div>
                )}
              </div>
            )}

            <Outlet />

            {/* Android App Only: Atelier Info & Policies */}
            <div className="android-app-only bg-white rounded-xl border border-[#E2E6EE] shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF7F2] border-b border-[#EDE8DF]">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#9A6700] font-bold">
                  Younora Atelier &amp; Policies
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <Link
                  to="/products"
                  className="flex items-center justify-between px-4 py-3 text-[#001244] font-semibold hover:bg-slate-50"
                >
                  <span>Explore All Garments</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
                <Link
                  to="/pages/about-us"
                  className="flex items-center justify-between px-4 py-3 text-slate-700 hover:bg-slate-50"
                >
                  <span>Atelier Heritage &amp; Craftsmanship</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
                <Link
                  to="/pages/shipping-returns"
                  className="flex items-center justify-between px-4 py-3 text-slate-700 hover:bg-slate-50"
                >
                  <span>Complimentary Shipping &amp; Returns</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
                <Link
                  to="/contact"
                  className="flex items-center justify-between px-4 py-3 text-slate-700 hover:bg-slate-50"
                >
                  <span>Contact &amp; Concierge Support</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default AccountLayout;

