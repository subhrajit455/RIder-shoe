import React, { Suspense } from 'react';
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

const lazyNamed = (loader, name) =>
  React.lazy(() => loader().then((mod) => ({ default: mod[name] })));

const RouteFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-[#C8A464]/30 border-t-[#14233C] animate-spin" />
  </div>
);

const Dashboard = lazyNamed(() => import('./pages/Dashboard'), 'Dashboard');
const StaffManagement = lazyNamed(() => import('./pages/StaffManagement'), 'StaffManagement');
const Profile = lazyNamed(() => import('./pages/Profile'), 'Profile');
const DesignShowcase = lazyNamed(() => import('./pages/DesignShowcase'), 'DesignShowcase');
const ProductListPage = lazyNamed(() => import('./pages/catalog/ProductListPage'), 'ProductListPage');
const ProductDetailPage = lazyNamed(() => import('./pages/catalog/ProductDetailPage'), 'ProductDetailPage');
const ProductFormPage = lazyNamed(() => import('./pages/catalog/ProductFormPage'), 'ProductFormPage');
const TaxonomyPage = lazyNamed(() => import('./pages/catalog/TaxonomyPage'), 'TaxonomyPage');
const BatchListPage = lazyNamed(() => import('./pages/inventory/BatchListPage'), 'BatchListPage');
const BatchDetailPage = lazyNamed(() => import('./pages/inventory/BatchDetailPage'), 'BatchDetailPage');
const ReceiveStockPage = lazyNamed(() => import('./pages/inventory/ReceiveStockPage'), 'ReceiveStockPage');
const StockAdjustmentsPage = lazyNamed(() => import('./pages/inventory/StockAdjustmentsPage'), 'StockAdjustmentsPage');
const MovementLedgerPage = lazyNamed(() => import('./pages/inventory/MovementLedgerPage'), 'MovementLedgerPage');
const LowStockPage = lazyNamed(() => import('./pages/inventory/LowStockPage'), 'LowStockPage');
const OrderListPage = lazyNamed(() => import('./pages/orders/OrderListPage'), 'OrderListPage');
const OrderDetailPage = lazyNamed(() => import('./pages/orders/OrderDetailPage'), 'OrderDetailPage');
const ManualOrderPage = lazyNamed(() => import('./pages/orders/ManualOrderPage'), 'ManualOrderPage');
const ShipmentListPage = lazyNamed(() => import('./pages/shipping/ShipmentListPage'), 'ShipmentListPage');
const PincodeShippingPage = lazyNamed(() => import('./pages/shipping/PincodeShippingPage'), 'PincodeShippingPage');
const CartListPage = lazyNamed(() => import('./pages/marketing/CartListPage'), 'CartListPage');
const WishlistListPage = lazyNamed(() => import('./pages/marketing/WishlistListPage'), 'WishlistListPage');
const ReturnListPage = lazyNamed(() => import('./pages/returns/ReturnListPage'), 'ReturnListPage');
const ReturnDetailPage = lazyNamed(() => import('./pages/returns/ReturnDetailPage'), 'ReturnDetailPage');
const ReviewListPage = lazyNamed(() => import('./pages/reviews/ReviewListPage'), 'ReviewListPage');
const CustomerListPage = lazyNamed(() => import('./pages/customers/CustomerListPage'), 'CustomerListPage');
const CustomerDetailPage = lazyNamed(() => import('./pages/customers/CustomerDetailPage'), 'CustomerDetailPage');
const ResellersHubPage = lazyNamed(() => import('./pages/resellers/ResellersHubPage'), 'ResellersHubPage');
const ResellerListPage = lazyNamed(() => import('./pages/resellers/ResellerListPage'), 'ResellerListPage');
const ResellerDetailPage = lazyNamed(() => import('./pages/resellers/ResellerDetailPage'), 'ResellerDetailPage');
const PayoutListPage = lazyNamed(() => import('./pages/resellers/PayoutListPage'), 'PayoutListPage');
const ResellerOrderListPage = lazyNamed(() => import('./pages/resellers/ResellerOrderListPage'), 'ResellerOrderListPage');
const ResellerInvoiceListPage = lazyNamed(() => import('./pages/resellers/ResellerInvoiceListPage'), 'ResellerInvoiceListPage');
const ResellerSettingsPage = lazyNamed(() => import('./pages/resellers/ResellerSettingsPage'), 'ResellerSettingsPage');
const CouponListPage = lazyNamed(() => import('./pages/marketing/CouponListPage'), 'CouponListPage');
const HomePageCms = lazyNamed(() => import('./pages/marketing/HomePageCms'), 'HomePageCms');
const BannerListPage = lazyNamed(() => import('./pages/marketing/BannerListPage'), 'BannerListPage');
const HomeSectionsPage = lazyNamed(() => import('./pages/marketing/HomeSectionsPage'), 'HomeSectionsPage');
const StaticPagesPage = lazyNamed(() => import('./pages/marketing/StaticPagesPage'), 'StaticPagesPage');
const EnquiryListPage = lazyNamed(() => import('./pages/marketing/EnquiryListPage'), 'EnquiryListPage');
const SettingsPage = lazyNamed(() => import('./pages/settings/SettingsPage'), 'SettingsPage');
const ReportsPage = lazyNamed(() => import('./pages/reports/ReportsPage'), 'ReportsPage');
const AuditLogPage = lazyNamed(() => import('./pages/audit/AuditLogPage'), 'AuditLogPage');
const NotFound = lazyNamed(() => import('./pages/NotFound'), 'NotFound');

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
            <Suspense fallback={<RouteFallback />}>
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
                  path="catalog"
                  element={<Navigate to="/catalog/products" replace />}
                />
                <Route
                  path="products"
                  element={
                    <PermissionGuard permission={PERMISSIONS.PRODUCTS_READ}>
                      <ProductListPage />
                    </PermissionGuard>
                  }
                />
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

                {/* Reselling Programme Routes (Phase S7: Unified Resellers Hub) */}
                <Route
                  path="resellers"
                  element={
                    <PermissionGuard permission={PERMISSIONS.RESELLERS_MANAGE}>
                      <ResellersHubPage />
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
                <Route path="payouts" element={<Navigate to="/resellers?tab=payouts" replace />} />
                <Route path="reselling/orders" element={<Navigate to="/resellers?tab=orders" replace />} />
                <Route path="reselling/invoices" element={<Navigate to="/resellers?tab=invoices" replace />} />
                <Route path="reselling/settings" element={<Navigate to="/resellers?tab=settings" replace />} />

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
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
