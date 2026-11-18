import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { ReturnListPage } from '../pages/returns/ReturnListPage';
import { ReturnDetailPage } from '../pages/returns/ReturnDetailPage';
import { ReviewListPage } from '../pages/reviews/ReviewListPage';
import { CustomerListPage } from '../pages/customers/CustomerListPage';
import { CustomerDetailPage } from '../pages/customers/CustomerDetailPage';

import { returnService } from '../services/return.service';
import { reviewService } from '../services/review.service';
import { customerService } from '../services/customer.service';

vi.mock('../services/return.service', () => ({
  returnService: {
    listReturns: vi.fn(),
    getReturn: vi.fn(),
    createReturn: vi.fn(),
  },
}));

vi.mock('../services/review.service', () => ({
  reviewService: {
    listReviews: vi.fn(),
    updateReviewStatus: vi.fn(),
    replyToReview: vi.fn(),
    deleteReview: vi.fn(),
    bulkUpdateStatus: vi.fn(),
  },
}));

vi.mock('../services/customer.service', () => ({
  customerService: {
    listCustomers: vi.fn(),
    getCustomer: vi.fn(),
    updateBlockStatus: vi.fn(),
    updateCodRestriction: vi.fn(),
    addAdminNote: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {}, initialEntries = ['/'] } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Concierge Staff',
      email: 'staff@younora.test',
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.MANUAL_RETURNS_MANAGE,
        PERMISSIONS.REVIEWS_MANAGE,
        PERMISSIONS.CUSTOMERS_READ,
        PERMISSIONS.CUSTOMERS_MANAGE,
      ],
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
          <MemoryRouter
            initialEntries={initialEntries}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Phase F5: CRM Returns, Reviews & Customer Accounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // 1. Manual Returns Registry
  // ---------------------------------------------------------------------------
  describe('Manual Returns Management', () => {
    const mockReturns = [
      {
        _id: 'ret-001',
        returnNo: 'RET-2611-0001',
        orderNo: 'YNR-2611-0001',
        customer: { name: 'Aarav Patel', email: 'aarav@example.com' },
        reason: 'SIZE_FIT_ISSUE',
        condition: 'LIKE_NEW',
        restocked: true,
        refund: {
          mode: 'ORIGINAL_SOURCE',
          amount: 850000, // ₹8,500.00
          reference: 'RFND_GATEWAY_123',
        },
        items: [
          {
            name: 'Chanderi Silk Kurta',
            qty: 1,
            unitPrice: 850000,
            batchNo: 'BAT-2026-001',
            condition: 'LIKE_NEW',
            restocked: true,
          },
        ],
        createdAt: new Date().toISOString(),
      },
    ];

    it('renders return records and KPIs correctly', async () => {
      returnService.listReturns.mockResolvedValue({
        data: mockReturns,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<ReturnListPage />);

      await waitFor(() => {
        expect(screen.getByText('RET-2611-0001')).toBeDefined();
      });

      expect(screen.getByText('YNR-2611-0001')).toBeDefined();
      expect(screen.getByText('Chanderi Silk Kurta')).toBeDefined();
      expect(screen.getByText('LIKE_NEW')).toBeDefined();
    });

    it('renders return detail page with batch restock linkage', async () => {
      returnService.getReturn.mockResolvedValueOnce({
        data: mockReturns[0],
      });

      renderWithProviders(
        <Routes>
          <Route path="/returns/:id" element={<ReturnDetailPage />} />
        </Routes>,
        { initialEntries: ['/returns/ret-001'] }
      );

      await waitFor(() => {
        expect(screen.getByText('RET-2611-0001')).toBeDefined();
      });

      expect(screen.getByText('Chanderi Silk Kurta')).toBeDefined();
      expect(screen.getByText('BAT-2026-001')).toBeDefined();
      expect(screen.getByText('Restocked')).toBeDefined();
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Product Reviews Moderation
  // ---------------------------------------------------------------------------
  describe('Product Reviews Moderation', () => {
    const mockReviews = [
      {
        _id: 'rev-001',
        product: { _id: 'prod-1', name: 'Banarasi Brocade Sherwani', title: 'Banarasi Brocade Sherwani' },
        customer: { _id: 'cust-1', name: 'Kabir Khan', email: 'kabir@example.com' },
        rating: 5,
        title: 'Exquisite craftsmanship!',
        comment: 'The zardozi embroidery is absolutely breathtaking. Fits true to size.',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      },
    ];

    it('renders reviews table and allows status moderation', async () => {
      reviewService.listReviews.mockResolvedValue({
        data: mockReviews,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<ReviewListPage />);

      await waitFor(() => {
        expect(screen.getByText('Exquisite craftsmanship!')).toBeDefined();
      });

      expect(screen.getByText('Kabir Khan')).toBeDefined();
      expect(screen.getByText('Banarasi Brocade Sherwani')).toBeDefined();
      expect(screen.getByText('PENDING')).toBeDefined();

      // Moderate to VISIBLE / Show (§6.7)
      reviewService.updateReviewStatus.mockResolvedValueOnce({
        message: 'Review status updated successfully',
      });

      const showBtn = screen.getByRole('button', { name: /(show|approve)/i });
      fireEvent.click(showBtn);

      await waitFor(() => {
        expect(reviewService.updateReviewStatus).toHaveBeenCalledWith('rev-001', {
          status: 'VISIBLE',
        });
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Customer Registry & Detail
  // ---------------------------------------------------------------------------
  describe('Customer Registry & Profiling', () => {
    const mockCustomers = [
      {
        _id: 'cust-6af3ff7cc9f3069220dd4dca',
        name: 'Tara Sutaria',
        email: 'tara@luxury.test',
        phone: '+919988776655',
        isBlocked: false,
        codRestricted: false,
        resellerStatus: 'NONE',
        totalOrders: 3,
        totalSpent: 12500000, // ₹1,25,000.00
        createdAt: '2026-10-15T10:00:00.000Z',
      },
    ];

    it('renders customer list page with spend metrics and status badges', async () => {
      customerService.listCustomers.mockResolvedValue({
        data: mockCustomers,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<CustomerListPage />);

      await waitFor(() => {
        expect(screen.getByText('Tara Sutaria')).toBeDefined();
      });

      expect(screen.getByText('tara@luxury.test')).toBeDefined();
      expect(screen.getByText('+919988776655')).toBeDefined();
      expect(screen.getByText('Active')).toBeDefined();
      expect(screen.getByText('Allowed')).toBeDefined();
    });

    it('renders customer detail page and toggles COD restriction', async () => {
      const singleCustomer = {
        ...mockCustomers[0],
        addresses: [
          {
            _id: 'addr-001',
            fullName: 'Tara Sutaria',
            addressLine1: 'Bandra West, Luxury Lane',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400050',
            phone: '+919988776655',
            isDefault: true,
          },
        ],
        orders: [
          {
            _id: 'ord-001',
            orderNo: 'YNR-2610-0012',
            createdAt: '2026-10-16T12:00:00.000Z',
            orderStatus: 'DELIVERED',
            paymentMethod: 'PREPAID',
            paymentStatus: 'PAID',
            totalAmount: 4500000,
            items: [{ name: 'Silk Lehenga' }],
          },
        ],
        adminNotes: [
          {
            note: 'VIP Atelier patron requested special festive packaging.',
            author: 'Atelier Concierge',
            createdAt: '2026-10-17T14:30:00.000Z',
          },
        ],
      };

      customerService.getCustomer.mockResolvedValue({
        data: singleCustomer,
      });

      renderWithProviders(
        <Routes>
          <Route path="/customers/:id" element={<CustomerDetailPage />} />
        </Routes>,
        { initialEntries: ['/customers/cust-6af3ff7cc9f3069220dd4dca'] }
      );

      await waitFor(() => {
        expect(screen.getByText('Tara Sutaria')).toBeDefined();
      });

      expect(screen.getByText('Active Patron')).toBeDefined();
      expect(screen.getByText('Order History (1)')).toBeDefined();

      // Check COD restriction toggle
      customerService.updateCodRestriction.mockResolvedValueOnce({
        message: 'Customer COD access restricted successfully',
      });

      const codToggleBtn = screen.getByText('Restrict COD');
      fireEvent.click(codToggleBtn);

      await waitFor(() => {
        expect(customerService.updateCodRestriction).toHaveBeenCalledWith(
          'cust-6af3ff7cc9f3069220dd4dca',
          { codRestricted: true }
        );
      });
    });
  });
});

