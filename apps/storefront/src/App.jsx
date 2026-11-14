import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { CartProvider } from './context/CartContext';
import { StorefrontLayout } from './layouts/StorefrontLayout';
import { HomePage } from './pages/HomePage';
import { ProductListingPage } from './pages/ProductListingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { BatchLookupPage } from './pages/BatchLookupPage';
import { StaticCmsPage } from './pages/StaticCmsPage';
import { DesignShowcase } from './pages/DesignShowcase';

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
        <CartProvider>
          <BrowserRouter>
            <Routes>
              {/* Luxury Storefront Shell Layout */}
              <Route element={<StorefrontLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/products" element={<ProductListingPage />} />
                <Route path="/category/:slug" element={<ProductListingPage />} />
                <Route path="/products/:slug" element={<ProductDetailPage />} />
                <Route path="/batches" element={<BatchLookupPage />} />
                <Route path="/pages/:slug" element={<StaticCmsPage />} />
                <Route path="/design" element={<DesignShowcase />} />
              </Route>

              {/* Catch-all redirect to Home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
