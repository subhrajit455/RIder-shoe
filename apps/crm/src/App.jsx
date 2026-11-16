import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { PermissionGuard } from './components/auth/PermissionGuard';
import { AppLayout } from './layouts/AppLayout';

import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { StaffManagement } from './pages/StaffManagement';
import { Profile } from './pages/Profile';
import { DesignShowcase } from './pages/DesignShowcase';
import { ProductListPage } from './pages/catalog/ProductListPage';
import { ProductDetailPage } from './pages/catalog/ProductDetailPage';
import { ProductFormPage } from './pages/catalog/ProductFormPage';
import { TaxonomyPage } from './pages/catalog/TaxonomyPage';
import { BatchListPage } from './pages/inventory/BatchListPage';
import { BatchDetailPage } from './pages/inventory/BatchDetailPage';
import { ReceiveStockPage } from './pages/inventory/ReceiveStockPage';
import { StockAdjustmentsPage } from './pages/inventory/StockAdjustmentsPage';
import { MovementLedgerPage } from './pages/inventory/MovementLedgerPage';
import { LowStockPage } from './pages/inventory/LowStockPage';
import { OrderListPage } from './pages/orders/OrderListPage';
import { OrderDetailPage } from './pages/orders/OrderDetailPage';
import { ManualOrderPage } from './pages/orders/ManualOrderPage';
import { ShipmentListPage } from './pages/shipping/ShipmentListPage';
import { PincodeShippingPage } from './pages/shipping/PincodeShippingPage';
import { CartListPage } from './pages/marketing/CartListPage';
import { WishlistListPage } from './pages/marketing/WishlistListPage';
import { ReturnListPage } from './pages/returns/ReturnListPage';
import { ReturnDetailPage } from './pages/returns/ReturnDetailPage';
import { ReviewListPage } from './pages/reviews/ReviewListPage';
import { CustomerListPage } from './pages/customers/CustomerListPage';
import { CustomerDetailPage } from './pages/customers/CustomerDetailPage';
import { ResellerListPage } from './pages/resellers/ResellerListPage';
import { ResellerDetailPage } from './pages/resellers/ResellerDetailPage';
import { PayoutListPage } from './pages/resellers/PayoutListPage';
import { ResellerOrderListPage } from './pages/resellers/ResellerOrderListPage';
import { ResellerInvoiceListPage } from './pages/resellers/ResellerInvoiceListPage';
import { ResellerSettingsPage } from './pages/resellers/ResellerSettingsPage';
import { CouponListPage } from './pages/marketing/CouponListPage';
import { HomePageCms } from './pages/marketing/HomePageCms';
import { BannerListPage } from './pages/marketing/BannerListPage';
import { HomeSectionsPage } from './pages/marketing/HomeSectionsPage';
import { StaticPagesPage } from './pages/marketing/StaticPagesPage';
import { EnquiryListPage } from './pages/marketing/EnquiryListPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { AuditLogPage } from './pages/audit/AuditLogPage';
import { NotFound } from './pages/NotFound';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <Routes>
              {/* Public Authentication Route */}
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <Login />
                  </PublicOnlyRoute>
                }
              />

              {/* Protected Administrative Shell */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Dashboard />} />

                {/* Catalog & Taxonomy Routes */}
                <Route
                  path="catalog/products"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PRODUCTS_READ}>
                      <ProductListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="catalog/products/new"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PRODUCTS_WRITE}>
                      <ProductFormPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="catalog/products/:id/edit"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PRODUCTS_WRITE}>
                      <ProductFormPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="catalog/products/:id"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PRODUCTS_READ}>
                      <ProductDetailPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="catalog/categories"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CATEGORIES_MANAGE}>
                      <TaxonomyPage />
                    </PermissionGuard>
                  }
                />

                {/* Inventory & FIFO Routes */}
                <Route
                  path="inventory/batches"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_READ}>
                      <BatchListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="inventory/batches/:id"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_READ}>
                      <BatchDetailPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="inventory/receive"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_WRITE}>
                      <ReceiveStockPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="inventory/adjustments"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_WRITE}>
                      <StockAdjustmentsPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="inventory/movements"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_READ}>
                      <MovementLedgerPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="inventory/low-stock"
                  element={
                    <PermissionGuard permission={PERMISSIONS.INVENTORY_READ}>
                      <LowStockPage />
                    </PermissionGuard>
                  }
                />

                {/* Sales & Fulfilment */}
                <Route
                  path="orders"
                  element={
                    <PermissionGuard permission={PERMISSIONS.ORDERS_READ}>
                      <OrderListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="cart-items"
                  element={
                    <PermissionGuard permission={PERMISSIONS.ORDERS_READ}>
                      <CartListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="wishlist-items"
                  element={
                    <PermissionGuard permission={PERMISSIONS.ORDERS_READ}>
                      <WishlistListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="orders/new"
                  element={
                    <PermissionGuard permission={PERMISSIONS.ORDERS_WRITE}>
                      <ManualOrderPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="orders/:orderNo"
                  element={
                    <PermissionGuard permission={PERMISSIONS.ORDERS_READ}>
                      <OrderDetailPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="shipments"
                  element={
                    <PermissionGuard permission={PERMISSIONS.SHIPPING_MANAGE}>
                      <ShipmentListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="shipping/pincode-rates"
                  element={
                    <PermissionGuard permission={PERMISSIONS.SETTINGS_MANAGE}>
                      <PincodeShippingPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="returns"
                  element={
                    <PermissionGuard permission={PERMISSIONS.MANUAL_RETURNS_MANAGE}>
                      <ReturnListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="returns/:id"
                  element={
                    <PermissionGuard permission={PERMISSIONS.MANUAL_RETURNS_MANAGE}>
                      <ReturnDetailPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="reviews"
                  element={
                    <PermissionGuard permission={PERMISSIONS.REVIEWS_MANAGE}>
                      <ReviewListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="customers"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CUSTOMERS_READ}>
                      <CustomerListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="customers/:id"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CUSTOMERS_READ}>
                      <CustomerDetailPage />
                    </PermissionGuard>
                  }
                />

                {/* Reselling Programme Routes */}
                <Route
                  path="resellers"
                  element={
                    <PermissionGuard permission={PERMISSIONS.RESELLERS_MANAGE}>
                      <ResellerListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="resellers/:id"
                  element={
                    <PermissionGuard permission={PERMISSIONS.RESELLERS_MANAGE}>
                      <ResellerDetailPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="payouts"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PAYOUTS_MANAGE}>
                      <PayoutListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="reselling/orders"
                  element={
                    <PermissionGuard permission={PERMISSIONS.RESELLERS_MANAGE}>
                      <ResellerOrderListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="reselling/invoices"
                  element={
                    <PermissionGuard permission={PERMISSIONS.RESELLING_INVOICES_READ}>
                      <ResellerInvoiceListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="reselling/settings"
                  element={
                    <PermissionGuard permission={PERMISSIONS.SETTINGS_MANAGE}>
                      <ResellerSettingsPage />
                    </PermissionGuard>
                  }
                />

                {/* Marketing & Content CMS Routes */}
                <Route
                  path="marketing/coupons"
                  element={
                    <PermissionGuard permission={PERMISSIONS.COUPONS_MANAGE}>
                      <CouponListPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="marketing/home-page"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CMS_MANAGE}>
                      <HomePageCms />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="marketing/banners"
                  element={<Navigate to="/marketing/home-page?tab=banners" replace />}
                />
                <Route
                  path="marketing/home-sections"
                  element={<Navigate to="/marketing/home-page?tab=sections" replace />}
                />
                <Route
                  path="marketing/pages"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CMS_MANAGE}>
                      <StaticPagesPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="marketing/enquiries"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CMS_MANAGE}>
                      <EnquiryListPage />
                    </PermissionGuard>
                  }
                />

                {/* Platform Administration, Reports & Audit */}
                <Route
                  path="settings"
                  element={
                    <PermissionGuard permission={PERMISSIONS.SETTINGS_MANAGE}>
                      <SettingsPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <PermissionGuard permission={PERMISSIONS.REPORTS_READ}>
                      <ReportsPage />
                    </PermissionGuard>
                  }
                />
                <Route
                  path="audit"
                  element={
                    <PermissionGuard permission={PERMISSIONS.AUDIT_READ}>
                      <AuditLogPage />
                    </PermissionGuard>
                  }
                />

                <Route
                  path="staff"
                  element={
                    <PermissionGuard role={ROLES.SUPER_ADMIN}>
                      <StaffManagement />
                    </PermissionGuard>
                  }
                />
                <Route path="profile" element={<Profile />} />
                {import.meta.env.DEV ? (
                  <Route path="design" element={<DesignShowcase />} />
                ) : null}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
