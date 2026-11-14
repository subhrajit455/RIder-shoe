import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MiniCartDrawer } from '../components/layout/MiniCartDrawer';
import { BatchLookupModal } from '../components/batch/BatchLookupModal';

export function StorefrontLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#001244]">
      {/* Pinned Storefront Navigation */}
      <Header />

      {/* Main Dynamic Storefront Viewport */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Global Brand Footer */}
      <Footer />

      {/* Slide-over MiniCart Drawer */}
      <MiniCartDrawer />

      {/* Global Batch Lineage Verification Modal */}
      <BatchLookupModal />
    </div>
  );
}

export default StorefrontLayout;

