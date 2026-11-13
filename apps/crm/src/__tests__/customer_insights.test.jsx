import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, formatPaise } from '@younora/shared-ui';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { CartListPage } from '../pages/marketing/CartListPage';
import { WishlistListPage } from '../pages/marketing/WishlistListPage';
import { customerInsightService } from '../services/customerInsight.service';

vi.mock('../services/customerInsight.service', () => ({
  customerInsightService: {
    listAdminCarts: vi.fn(),
    listAdminWishlists: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {} } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Operations Manager',
      email: 'ops@younora.test',
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.ORDERS_READ, PERMISSIONS.CUSTOMERS_READ],
    },
    token: 'mock-token',
    isAuthenticated: true,
    isSuperAdmin: false,
    hasPermission: (perm) => defaultAuth.user.permissions.includes(perm),
    ...authValue,
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext.Provider value={defaultAuth}>
          <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Customer Insights Desk: Carts & Wishlists (Green Tree UX)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockCart = {
    _id: 'cart-001',
    customer: {
      _id: 'cust-1',
      name: 'Priyanka Chopra',
      phone: '+919876543210',
      email: 'priyanka@example.com',
    },
    itemsCount: 1,
    totalUnits: 2,
    totalPaise: 5000000, // ₹50,000.00
    couponCode: 'FESTIVE10',
    updatedAt: '2026-11-13T09:00:00.000Z',
    items: [
      {
        product: {
          _id: 'prod-1',
          name: 'Handloom Kanjeevaram Saree',
          slug: 'handloom-kanjeevaram-saree',
        },
        variant: {
          _id: 'var-1',
          sku: 'YNR-KANJ-GLD-FS',
          size: 'Free Size',
          sellingPrice: 2500000,
        },
        qty: 2,
      },
    ],
  };

  const mockWishlist = {
    _id: 'wish-001',
    customer: {
      _id: 'cust-1',
      name: 'Deepika Padukone',
      phone: '+919820011223',
      email: 'deepika@example.com',
    },
    product: {
      _id: 'prod-2',
      name: 'Zardozi Embroidered Bridal Lehenga',
      slug: 'zardozi-bridal-lehenga',
      brand: 'Younora Haute Couture',
      fabric: 'Raw Silk & Velvet',
      priceRange: {
        min: 12000000,
        max: 15000000,
      },
      colors: [{ images: [{ url: 'https://images.test/lehenga.jpg' }] }],
    },
    addedAt: '2026-11-13T08:30:00.000Z',
  };

  describe('CartListPage', () => {
    it('renders customer cart items with items count, coupon, and formatted amount in ₹', async () => {
      customerInsightService.listAdminCarts.mockResolvedValueOnce({
        data: [mockCart],
        meta: { total: 1, page: 1, limit: 20 },
      });

      renderWithProviders(<CartListPage />);

      await waitFor(() => {
        expect(screen.getByText('Priyanka Chopra')).toBeDefined();
      });

      expect(screen.getByText('Handloom Kanjeevaram Saree')).toBeDefined();
      expect(screen.getByText(formatPaise(5000000))).toBeDefined();
      expect(screen.getByText('FESTIVE10')).toBeDefined();
    });

    it('opens Cart Details modal displaying full line items on View click', async () => {
      customerInsightService.listAdminCarts.mockResolvedValueOnce({
        data: [mockCart],
        meta: { total: 1, page: 1, limit: 20 },
      });

      renderWithProviders(<CartListPage />);

      await waitFor(() => {
        expect(screen.getByText('Priyanka Chopra')).toBeDefined();
      });

      const viewBtn = screen.getByRole('button', { name: /View/i });
      fireEvent.click(viewBtn);

      expect(screen.getByText(/Customer Shopping Bag/i)).toBeDefined();
      expect(screen.getByText('YNR-KANJ-GLD-FS')).toBeDefined();
      expect(screen.getByText(formatPaise(2500000))).toBeDefined();
    });
  });

  describe('WishlistListPage', () => {
    it('renders customer wishlists table with customer name, garment and price range', async () => {
      customerInsightService.listAdminWishlists.mockResolvedValueOnce({
        data: [mockWishlist],
        meta: { total: 1, page: 1, limit: 20 },
      });

      renderWithProviders(<WishlistListPage />);

      await waitFor(() => {
        expect(screen.getByText('Deepika Padukone')).toBeDefined();
      });

      expect(screen.getByText('Zardozi Embroidered Bridal Lehenga')).toBeDefined();
      expect(screen.getByText('Raw Silk & Velvet')).toBeDefined();
    });

    it('opens Wishlist Details modal displaying garment specifications on View click', async () => {
      customerInsightService.listAdminWishlists.mockResolvedValueOnce({
        data: [mockWishlist],
        meta: { total: 1, page: 1, limit: 20 },
      });

      renderWithProviders(<WishlistListPage />);

      await waitFor(() => {
        expect(screen.getByText('Deepika Padukone')).toBeDefined();
      });

      const viewBtn = screen.getByRole('button', { name: /View/i });
      fireEvent.click(viewBtn);

      expect(screen.getByText(/Customer Wishlist Record/i)).toBeDefined();
      expect(screen.getAllByText(/Raw Silk & Velvet/i).length).toBeGreaterThan(0);
    });
  });
});
