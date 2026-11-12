import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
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
import { ProductFormPage } from './pages/catalog/ProductFormPage';
import { TaxonomyPage } from './pages/catalog/TaxonomyPage';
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
                  path="catalog/categories"
                  element={
                    <PermissionGuard permission={PERMISSIONS.CATEGORIES_MANAGE}>
                      <TaxonomyPage />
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
                <Route path="design" element={<DesignShowcase />} />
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
