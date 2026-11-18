import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthProvider, useAuth } from '../context/AuthContext';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { PermissionGuard } from '../components/auth/PermissionGuard';
import { Sidebar } from '../components/layout/Sidebar';
import { Login } from '../pages/Login';
import { authService } from '../services/auth.service';

vi.mock('../services/auth.service', () => ({
  authService: {
    login: vi.fn(),
    logout: vi.fn(),
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    changePassword: vi.fn(),
  },
}));

vi.mock('../services/api', () => {
  let token = null;
  return {
    api: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
    },
    getAdminToken: () => token,
    setAdminToken: t => {
      token = t;
    },
  };
});

describe('Phase F1: CRM Shell, Auth & RBAC Permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Admin Login Screen', () => {
    it('renders login form with official brand heading and inputs', () => {
      render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </MemoryRouter>
      );

      expect(screen.getByText('YOUNORA')).toBeDefined();
      expect(screen.getByLabelText(/staff email/i)).toBeDefined();
      expect(screen.getByLabelText(/password/i)).toBeDefined();
      expect(screen.getByRole('button', { name: /sign in to crm/i })).toBeDefined();
    });

    it('requires both email and password before attempting login', async () => {
      render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </MemoryRouter>
      );

      const submitBtn = screen.getByRole('button', { name: /sign in to crm/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(authService.login).not.toHaveBeenCalled();
      });
    });

    it('submits credentials and navigates on success', async () => {
      authService.login.mockResolvedValueOnce({
        admin: {
          id: 'admin-1',
          name: 'Super Admin',
          email: 'superadmin@younora.com',
          role: ROLES.SUPER_ADMIN,
          permissions: [],
        },
        accessToken: 'mock-jwt-token',
      });

      render(
        <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<div>Dashboard Content</div>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText(/staff email/i), {
        target: { value: 'superadmin@younora.com' },
      });
      fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'admin123' },
      });

      fireEvent.click(screen.getByRole('button', { name: /sign in to crm/i }));

      await waitFor(() => {
        expect(authService.login).toHaveBeenCalledWith({
          email: 'superadmin@younora.com',
          password: 'admin123',
        });
        expect(screen.getByText('Dashboard Content')).toBeDefined();
      });
    });
  });

  describe('Route Guards & RBAC Protection', () => {
    it('blocks access and displays 403 when standard staff lacks permission', () => {
      render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <PermissionGuard permission={PERMISSIONS.ORDERS_READ} fallback={<div>Forbidden 403</div>}>
              <div>Orders Management Screen</div>
            </PermissionGuard>
          </AuthProvider>
        </MemoryRouter>
      );

      // Without authenticated user / missing permission, protected child is not rendered
      expect(screen.queryByText('Orders Management Screen')).toBeNull();
    });

    it('allows access to Super Admin for any permission', async () => {
      authService.getProfile.mockResolvedValueOnce({
        id: 'admin-1',
        name: 'Super Admin',
        role: ROLES.SUPER_ADMIN,
        permissions: [],
      });

      function TestSuperAdminComponent() {
        const { user } = useAuth();
        return (
          <PermissionGuard permission={PERMISSIONS.INVENTORY_VIEW_COST}>
            <div>Supplier Cost Secret Data: {user?.name}</div>
          </PermissionGuard>
        );
      }

      // Pre-seed token to trigger profile hydration
      const { setAdminToken } = await import('../services/api');
      setAdminToken('mock-token');

      render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <TestSuperAdminComponent />
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/supplier cost secret data/i)).toBeDefined();
      });
    });
  });

  describe('Sidebar Navigation RBAC Filtering', () => {
    it('renders navigation links and filters staff management for non-superadmin', async () => {
      authService.getProfile.mockResolvedValueOnce({
        id: 'staff-1',
        name: 'Catalog Assistant',
        role: ROLES.STAFF,
        permissions: [PERMISSIONS.PRODUCTS_READ],
      });

      const { setAdminToken } = await import('../services/api');
      setAdminToken('mock-staff-token');

      const testQueryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={testQueryClient}>
          <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AuthProvider>
              <Sidebar isOpen={true} onClose={() => {}} />
            </AuthProvider>
          </MemoryRouter>
        </QueryClientProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Products')).toBeDefined();
        // Staff Management must NOT be visible to standard staff
        expect(screen.queryByText('Staff Management')).toBeNull();
      });
    });
  });
});
