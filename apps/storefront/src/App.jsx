import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { CustomerAuthProvider } from './context/CustomerAuthContext';
import { CartProvider } from './context/CartContext';
import { StorefrontLayout } from './layouts/StorefrontLayout';
import { AuthLayout } from './layouts/AuthLayout';

// Catalog & Checkout Pages
import { HomePage } from './pages/HomePage';
import { ProductListingPage } from './pages/ProductListingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { OrderFailedPage } from './pages/OrderFailedPage';
import { BatchLookupPage } from './pages/BatchLookupPage';
import { StaticCmsPage } from './pages/StaticCmsPage';
import { ContactPage } from './pages/ContactPage';
import { DesignShowcase } from './pages/DesignShowcase';

// Customer Auth Pages (Phase F10)
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';

// Customer Account Portal Pages (Phase F10)
import { AccountLayout } from './pages/account/AccountLayout';
import { AccountProfilePage } from './pages/account/AccountProfilePage';
import { SavedAddressesPage } from './pages/account/SavedAddressesPage';
import { CustomerOrdersPage } from './pages/account/CustomerOrdersPage';
import { CustomerOrderDetailPage } from './pages/account/CustomerOrderDetailPage';
import { WishlistPage } from './pages/account/WishlistPage';
import { CustomerNotificationsPage } from './pages/account/CustomerNotificationsPage';

// Return Policy & Concierge Desk (Phase F10)
import { ReturnPolicyPage } from './pages/ReturnPolicyPage';

// Reseller Panel Pages (Phase F10)
import { ResellerLayout } from './pages/reseller/ResellerLayout';
import { ResellerDashboardPage } from './pages/reseller/ResellerDashboardPage';
import { ResellerOrdersPage } from './pages/reseller/ResellerOrdersPage';
import { ResellerWalletPage } from './pages/reseller/ResellerWalletPage';
import { ResellerOnboardingPage } from './pages/reseller/ResellerOnboardingPage';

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
        <CustomerAuthProvider>
          <CartProvider>
            <BrowserRouter
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
              }}
            >
              <Routes>
                {/* Luxury Storefront Shell Layout */}
                <Route element={<StorefrontLayout />}>
                  {/* Public Catalog & Browsing */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/products" element={<ProductListingPage />} />
                  <Route path="/new-arrivals" element={<Navigate to="/products?sort=newest" replace />} />
                  <Route path="/best-sellers" element={<Navigate to="/products?sort=bestsellers" replace />} />
                  <Route path="/category/:slug" element={<ProductListingPage />} />
                  <Route path="/products/:slug" element={<ProductDetailPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order-success/:orderNo" element={<OrderSuccessPage />} />
                  <Route path="/order-failed" element={<OrderFailedPage />} />
                  <Route path="/batches" element={<BatchLookupPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/pages/contact" element={<ContactPage />} />
                  <Route path="/pages/:slug" element={<StaticCmsPage />} />
                  <Route path="/design" element={<DesignShowcase />} />

                  {/* Standalone Wishlist & Return Concierge */}
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/returns" element={<ReturnPolicyPage />} />
                  <Route path="/pages/return-policy" element={<ReturnPolicyPage />} />

                  {/* Customer Account Portal */}
                  <Route path="/account" element={<AccountLayout />}>
                    <Route index element={<AccountProfilePage />} />
                    <Route path="profile" element={<AccountProfilePage />} />
                    <Route path="addresses" element={<SavedAddressesPage />} />
                    <Route path="orders" element={<CustomerOrdersPage />} />
                    <Route path="orders/:orderNo" element={<CustomerOrderDetailPage />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="notifications" element={<CustomerNotificationsPage />} />
                  </Route>

                  {/* Dedicated Reseller Partner Portal */}
                  <Route path="/reseller" element={<ResellerLayout />}>
                    <Route index element={<ResellerDashboardPage />} />
                    <Route path="orders" element={<ResellerOrdersPage />} />
                    <Route path="wallet" element={<ResellerWalletPage />} />
                    <Route path="activate" element={<ResellerOnboardingPage />} />
                    <Route path="onboarding" element={<ResellerOnboardingPage />} />
                  </Route>
                </Route>

                {/* Customer Authentication (Distraction-Free Minimal Shell) */}
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                </Route>

                {/* Catch-all redirect to Home */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </CustomerAuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
