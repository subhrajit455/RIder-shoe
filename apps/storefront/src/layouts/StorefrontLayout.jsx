import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { BatchLookupModal } from '../components/batch/BatchLookupModal';
import { ErrorBoundary } from '../components/common/ErrorBoundary';

export function StorefrontLayout() {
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
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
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
