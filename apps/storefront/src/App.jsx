import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { CustomerAuthProvider } from './context/CustomerAuthContext';
import { CartProvider } from './context/CartContext';
import { StorefrontLayout } from './layouts/StorefrontLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { HomePage } from './pages/HomePage';

const lazyNamed = (loader, name) =>
  React.lazy(() => loader().then((mod) => ({ default: mod[name] })));

const RouteFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-[#C8A464]/30 border-t-[#14233C] animate-spin" />
  </div>
);

// Catalog & Checkout Pages
const CategoriesPage = lazyNamed(() => import('./pages/CategoriesPage'), 'CategoriesPage');
const ProductListingPage = lazyNamed(() => import('./pages/ProductListingPage'), 'ProductListingPage');
const ProductDetailPage = lazyNamed(() => import('./pages/ProductDetailPage'), 'ProductDetailPage');
const CartPage = lazyNamed(() => import('./pages/CartPage'), 'CartPage');
const CheckoutPage = lazyNamed(() => import('./pages/CheckoutPage'), 'CheckoutPage');
const OrderSuccessPage = lazyNamed(() => import('./pages/OrderSuccessPage'), 'OrderSuccessPage');
const OrderFailedPage = lazyNamed(() => import('./pages/OrderFailedPage'), 'OrderFailedPage');
const BatchLookupPage = lazyNamed(() => import('./pages/BatchLookupPage'), 'BatchLookupPage');
const StaticCmsPage = lazyNamed(() => import('./pages/StaticCmsPage'), 'StaticCmsPage');
const ContactPage = lazyNamed(() => import('./pages/ContactPage'), 'ContactPage');
const DesignShowcase = lazyNamed(() => import('./pages/DesignShowcase'), 'DesignShowcase');

// Customer Auth Pages (Phase F10)
const LoginPage = lazyNamed(() => import('./pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('./pages/auth/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const VerifyEmailPage = lazyNamed(() => import('./pages/auth/VerifyEmailPage'), 'VerifyEmailPage');

// Customer Account Portal Pages (Phase F10)
const AccountLayout = lazyNamed(() => import('./pages/account/AccountLayout'), 'AccountLayout');
const AccountProfilePage = lazyNamed(() => import('./pages/account/AccountProfilePage'), 'AccountProfilePage');
const SavedAddressesPage = lazyNamed(() => import('./pages/account/SavedAddressesPage'), 'SavedAddressesPage');
const CustomerOrdersPage = lazyNamed(() => import('./pages/account/CustomerOrdersPage'), 'CustomerOrdersPage');
const CustomerOrderDetailPage = lazyNamed(() => import('./pages/account/CustomerOrderDetailPage'), 'CustomerOrderDetailPage');
const WishlistPage = lazyNamed(() => import('./pages/account/WishlistPage'), 'WishlistPage');
const CustomerNotificationsPage = lazyNamed(() => import('./pages/account/CustomerNotificationsPage'), 'CustomerNotificationsPage');

// Return Policy & Concierge Desk (Phase F10)
const ReturnPolicyPage = lazyNamed(() => import('./pages/ReturnPolicyPage'), 'ReturnPolicyPage');

// Reseller Panel Pages (Phase F10)
const ResellerLayout = lazyNamed(() => import('./pages/reseller/ResellerLayout'), 'ResellerLayout');
const ResellerDashboardPage = lazyNamed(() => import('./pages/reseller/ResellerDashboardPage'), 'ResellerDashboardPage');
const ResellerOrdersPage = lazyNamed(() => import('./pages/reseller/ResellerOrdersPage'), 'ResellerOrdersPage');
const ResellerWalletPage = lazyNamed(() => import('./pages/reseller/ResellerWalletPage'), 'ResellerWalletPage');
const ResellerOnboardingPage = lazyNamed(() => import('./pages/reseller/ResellerOnboardingPage'), 'ResellerOnboardingPage');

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
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                {/* Luxury Storefront Shell Layout */}
                <Route element={<StorefrontLayout />}>
                  {/* Public Catalog & Browsing */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/categories" element={<CategoriesPage />} />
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
              </Suspense>
            </BrowserRouter>
          </CartProvider>
        </CustomerAuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
