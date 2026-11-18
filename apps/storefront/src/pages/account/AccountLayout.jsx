import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import {
  User,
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
      toast.info('You have safely signed out of Younora Atelier');
    } catch {
      toast.error('Failed to log out');
    }
  };

  const navItems = [
    { label: 'Profile & Addresses', path: '/account', icon: User, end: true },
    { label: 'My Orders & Tracking', path: '/account/orders', icon: Package },
    { label: 'Saved Wishlist', path: '/account/wishlist', icon: Heart },
    { label: 'In-App Notifications', path: '/account/notifications', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* User Atelier Header Banner */}
        <div className="bg-white rounded-lg border border-[#E2E6EE] p-6 sm:p-8 shadow-xs mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#001244] via-[#D4AF37] to-[#001244]" />

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#001244] text-[#D4AF37] flex items-center justify-center font-serif text-xl font-bold border-2 border-[#D4AF37]/50 shadow-xs">
              {customer?.name ? customer.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#001244]">
                  {customer?.name || 'Valued Client'}
                </h1>
                {isReseller ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-[#FFE7A8] text-[#9A6700] border border-[#D4AF37]/40">
                    <Briefcase className="w-3 h-3" />
                    Verified Reseller
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-slate-100 text-slate-700">
                    <ShieldCheck className="w-3 h-3 text-[#D4AF37]" />
                    Atelier Member
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                <span>{customer?.email}</span>
                {customer?.phone && (
                  <>
                    <span>&bull;</span>
                    <span>+91 {customer.phone}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            {isResellerProgrammeEnabled && (
              <NavLink
                to={isReseller ? '/reseller' : '/reseller/activate'}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded border transition-colors ${
                  isReseller
                    ? 'border-[#D4AF37] text-[#9A6700] bg-white hover:bg-[#FFE7A8]/20'
                    : 'border-[#D4AF37] text-[#001244] bg-[#FFE7A8] hover:bg-[#f6d78a]'
                }`}
              >
                {isReseller ? (
                  <Briefcase className="w-3.5 h-3.5 text-[#9A6700]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#9A6700]" />
                )}
                <span>{isReseller ? 'Reseller Hub' : 'Apply as Reseller'}</span>
              </NavLink>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Account Master Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Side Navigation */}
          <aside className="lg:col-span-1">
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
                        `flex items-center justify-between px-3.5 py-2.5 rounded-md text-xs font-medium transition-colors ${
                          isActive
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
          <main className="lg:col-span-3">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export default AccountLayout;

