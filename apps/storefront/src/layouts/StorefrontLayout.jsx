import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { BatchLookupModal } from '../components/batch/BatchLookupModal';
import { ErrorBoundary } from '../components/common/ErrorBoundary';

function getFallbackRoute(pathname) {
  if (pathname.startsWith('/account/orders/')) return '/account/orders';
  if (pathname.startsWith('/products/') || pathname.startsWith('/category/')) return '/products';
  return '/';
}

export function StorefrontLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const isPdp = location.pathname.startsWith('/products/') && location.pathname !== '/products';
  const isCheckout = location.pathname.startsWith('/checkout');
  const isBottomNavHidden = isPdp || isCheckout;
  const isNestedPage = location.pathname !== '/';

  const handleAndroidBack = () => {
    const historyIdx = typeof window !== 'undefined' ? window.history.state?.idx : 0;
    if (typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(getFallbackRoute(location.pathname), { replace: true });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#001244] overflow-x-clip w-full">
      {/* WCAG AA Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#001244] focus:text-[#D4AF37] focus:font-bold focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#D4AF37] rounded transition-all"
      >
        Skip to main content
      </a>

      {/* Pinned Storefront Navigation */}
      <Header />

      {/* Main Dynamic Storefront Viewport */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 focus:outline-none ${isBottomNavHidden ? 'ynr-bottom-nav-hidden' : ''}`}
      >
        {isNestedPage && (
          <div className="android-app-back-button px-4 sm:px-6 lg:px-8 pt-3 pb-1 max-w-7xl w-full mx-auto">
            <button
              type="button"
              onClick={handleAndroidBack}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 border border-[#EDE8DF] text-[#001244] font-semibold text-xs sm:text-sm shadow-xs hover:bg-white active:scale-95 transition-all cursor-pointer"
              aria-label="Go Back"
            >
              <ArrowLeft className="w-4 h-4 text-[#001244]" />
              <span>Back</span>
            </button>
          </div>
        )}
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* Global Brand Footer */}
      <Footer />

      {/* Global Batch Lineage Verification Modal */}
      <BatchLookupModal />

      {/* Global Mobile Bottom Navigation Tray (Only shows when mobile responsive) */}
      <MobileBottomNav />
    </div>
  );
}

export default StorefrontLayout;
