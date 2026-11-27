import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@younora/shared-ui';
import { ROLES, PERMISSIONS } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { ResellerListPage } from '../pages/resellers/ResellerListPage';
import { ResellerDetailPage } from '../pages/resellers/ResellerDetailPage';
import { PayoutListPage } from '../pages/resellers/PayoutListPage';
import { ResellerOrderListPage } from '../pages/resellers/ResellerOrderListPage';
import { ResellerInvoiceListPage } from '../pages/resellers/ResellerInvoiceListPage';
import { ResellerSettingsPage } from '../pages/resellers/ResellerSettingsPage';

import { resellingService } from '../services/reselling.service';
import { orderService } from '../services/order.service';

vi.mock('../services/reselling.service', () => ({
  resellingService: {
    listResellers: vi.fn(),
    getReseller: vi.fn(),
    approveReseller: vi.fn(),
    rejectReseller: vi.fn(),
    suspendReseller: vi.fn(),
    reactivateReseller: vi.fn(),
    updateKyc: vi.fn(),
    adjustWallet: vi.fn(),
    listPayouts: vi.fn(),
    exportPayoutsCsv: vi.fn(),
    approvePayout: vi.fn(),
    markPayoutPaid: vi.fn(),
    rejectPayout: vi.fn(),
    listResellingOrders: vi.fn(),
    listResellingInvoices: vi.fn(),
    getSettings: vi.fn(),
    updateResellingSettings: vi.fn(),
  },
}));

vi.mock('../services/order.service', () => ({
  orderService: {
    downloadInvoice: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {}, initialEntries = ['/'] } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Trade Concierge',
      email: 'resellers@younora.test',
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.RESELLERS_MANAGE,
        PERMISSIONS.PAYOUTS_MANAGE,
        PERMISSIONS.RESELLING_INVOICES_READ,
        PERMISSIONS.SETTINGS_MANAGE,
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

describe('Phase F6: CRM Reselling Ecosystem', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // 1. Reseller Directory
  // ---------------------------------------------------------------------------
  describe('Reseller Directory & Lifecycle', () => {
    const mockResellers = [
      {
        _id: 'rsl-001',
        resellerCode: 'RSL-2611-0001',
        businessName: 'Silk & Zari Boutique',
        name: 'Meera Rajput',
        email: 'meera@silkboutique.test',
        phone: '+919876543210',
        resellerStatus: 'APPROVED',
        kyc: { status: 'VERIFIED' },
        wallet: {
          lifetimeEarnings: 4500000, // ₹45,000.00
          withdrawableBalance: 1200000, // ₹12,000.00
          pendingBalance: 500000,
          totalPaidOut: 2800000,
        },
        createdAt: new Date().toISOString(),
      },
    ];

    it('renders reseller partners table and high-level KPIs', async () => {
      resellingService.listResellers.mockResolvedValue({
        data: mockResellers,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<ResellerListPage />);

      await waitFor(() => {
        expect(screen.getByText('Silk & Zari Boutique')).toBeDefined();
      });

      expect(screen.getByText('RSL-2611-0001')).toBeDefined();
      expect(screen.getByText('meera@silkboutique.test')).toBeDefined();
      expect(screen.getByText('Approved')).toBeDefined();
    });

    it('renders reseller detail page, audits KYC, and records wallet adjustment', async () => {
      const singleResellerData = {
        reseller: {
          ...mockResellers[0],
          resellerStatus: 'PENDING',
          payoutDetails: {
            mode: 'BANK_TRANSFER',
            accountHolderName: 'Meera Rajput',
            bankName: 'HDFC Bank',
            accountNumber: '**** **** 1234',
            ifscCode: 'HDFC0001234',
          },
          kyc: {
            panNumber: 'ABCDE1234F',
            documentType: 'PAN_CARD',
            status: 'PENDING',
          },
        },
        wallet: mockResellers[0].wallet,
        ledger: [
          {
            _id: 'tx-001',
            type: 'EARNING',
            amount: 250000,
            status: 'AVAILABLE',
            createdAt: new Date().toISOString(),
            description: 'Commission for order YNR-2611-0001',
          },
        ],
        orders: [
          {
            _id: 'ord-001',
            orderNo: 'YNR-2611-0001',
            createdAt: new Date().toISOString(),
            resellerMarginTotal: 250000,
            totalAmount: 1250000,
            marginStatus: 'AVAILABLE',
          },
        ],
        payouts: [],
      };

      resellingService.getReseller.mockResolvedValue({
        data: singleResellerData,
      });

      renderWithProviders(
        <Routes>
          <Route path="/resellers/:id" element={<ResellerDetailPage />} />
        </Routes>,
        { initialEntries: ['/resellers/rsl-001'] }
      );

      await waitFor(() => {
        expect(screen.getByText('Silk & Zari Boutique')).toBeDefined();
      });

      // Approve pending reseller
      resellingService.approveReseller.mockResolvedValue({
        message: 'Reseller approved with code RSL-2611-0001',
      });

      const approveBtn = screen.getByRole('button', { name: /approve partner/i });
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(resellingService.approveReseller).toHaveBeenCalledWith('rsl-001');
      });

      // Switch to ledger tab and adjust wallet
      const ledgerTabBtn = screen.getByRole('button', { name: /wallet ledger/i });
      fireEvent.click(ledgerTabBtn);

      await waitFor(() => {
        expect(screen.getByText('Commission for order YNR-2611-0001')).toBeDefined();
      });

      // Open manual balance adjustment modal
      resellingService.adjustWallet.mockResolvedValue({
        message: 'Wallet adjustment processed successfully',
      });

      const adjustBtn = screen.getByRole('button', { name: /manual balance adjustment/i });
      fireEvent.click(adjustBtn);

      expect(screen.getByText('Manual Wallet Ledger Adjustment')).toBeDefined();

      const amountInput = screen.getByPlaceholderText('e.g. 500');
      fireEvent.change(amountInput, { target: { value: '500' } });

      const noteInput = screen.getByPlaceholderText(/promotional campaign bonus/i);
      fireEvent.change(noteInput, { target: { value: 'Promotional onboarding credit' } });

      const recordBtn = screen.getByRole('button', { name: /record adjustment/i });
      fireEvent.click(recordBtn);

      await waitFor(() => {
        expect(resellingService.adjustWallet).toHaveBeenCalledWith('rsl-001', {
          type: 'ADJUSTMENT_CREDIT',
          amountPaise: 50000,
          note: 'Promotional onboarding credit',
        });
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Payouts Desk & Settlements
  // ---------------------------------------------------------------------------
  describe('Payouts Queue & Settlement', () => {
    const mockPayouts = [
      {
        _id: 'pay-001',
        payoutNo: 'PAY-2611-0001',
        amount: 1500000, // ₹15,000.00
        status: 'PENDING',
        reseller: {
          _id: 'rsl-001',
          resellerCode: 'RSL-2611-0001',
          businessName: 'Silk & Zari Boutique',
        },
        destinationAccount: {
          accountNumber: '****1234',
          ifscCode: 'HDFC0001234',
          bankName: 'HDFC Bank',
        },
        createdAt: new Date().toISOString(),
      },
    ];

    it('renders payout requests and approves request', async () => {
      resellingService.listPayouts.mockResolvedValue({
        data: mockPayouts,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<PayoutListPage />);

      await waitFor(() => {
        expect(screen.getByText('PAY-2611-0001')).toBeDefined();
      });

      expect(screen.getByText('Silk & Zari Boutique')).toBeDefined();
      expect(screen.getByText('HDFC Bank')).toBeDefined();

      // Approve Payout
      resellingService.approvePayout.mockResolvedValue({
        message: 'Payout PAY-2611-0001 approved',
      });

      const approveBtn = screen.getByRole('button', { name: /approve/i });
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(resellingService.approvePayout).toHaveBeenCalledWith('pay-001');
      });
    });

    it('marks approved payout as paid with UTR reference', async () => {
      const approvedPayout = {
        ...mockPayouts[0],
        status: 'APPROVED',
      };

      resellingService.listPayouts.mockResolvedValue({
        data: [approvedPayout],
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<PayoutListPage />);

      await waitFor(() => {
        expect(screen.getByText('PAY-2611-0001')).toBeDefined();
      });

      resellingService.markPayoutPaid.mockResolvedValue({
        message: 'Payout PAY-2611-0001 marked as paid',
      });

      const markPaidBtn = screen.getByRole('button', { name: /mark paid/i });
      fireEvent.click(markPaidBtn);

      expect(screen.getByText(/record settlement for pay-2611-0001/i)).toBeDefined();

      const utrInput = screen.getByPlaceholderText(/cms123456789012/i);
      fireEvent.change(utrInput, { target: { value: 'UTR9876543210' } });

      const confirmBtn = screen.getByRole('button', { name: /confirm settlement/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(resellingService.markPayoutPaid).toHaveBeenCalledWith('pay-001', {
          utr: 'UTR9876543210',
          paymentMode: 'IMPS',
          adminNote: undefined,
        });
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Reselling Orders & Invoices
  // ---------------------------------------------------------------------------
  describe('Reselling Orders & Trade Invoices', () => {
    it('renders reselling orders ledger', async () => {
      const mockOrders = [
        {
          _id: 'ord-001',
          orderNo: 'YNR-2611-0002',
          reseller: {
            businessName: 'Silk & Zari Boutique',
            resellerCode: 'RSL-2611-0001',
          },
          shippingAddress: { city: 'Jaipur', state: 'Rajasthan' },
          pricing: { grandTotal: 2500000 },
          resellerMarginTotal: 500000,
          orderStatus: 'DELIVERED',
          marginStatus: 'AVAILABLE',
          createdAt: new Date().toISOString(),
        },
      ];

      resellingService.listResellingOrders.mockResolvedValue({
        data: mockOrders,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      renderWithProviders(<ResellerOrderListPage />);

      await waitFor(() => {
        expect(screen.getByText('YNR-2611-0002')).toBeDefined();
      });

      expect(screen.getByText('Silk & Zari Boutique')).toBeDefined();
      expect(screen.getByText('Jaipur, Rajasthan')).toBeDefined();
      expect(screen.getByText('AVAILABLE')).toBeDefined();
    });

    it('renders reselling trade invoices and triggers download', async () => {
      const mockInvoices = [
        {
          _id: 'inv-001',
          number: 'RINV-2611-0001',
          orderNo: 'YNR-2611-0002',
          reseller: { businessName: 'Silk & Zari Boutique', resellerCode: 'RSL-2611-0001' },
          buyer: { name: 'Kavita Singhania' },
          amount: 2500000,
          generatedAt: new Date().toISOString(),
        },
      ];

      resellingService.listResellingInvoices.mockResolvedValue({
        data: mockInvoices,
        meta: { page: 1, totalPages: 1, total: 1 },
      });

      orderService.downloadInvoice.mockResolvedValue(new Blob(['fake-pdf']));

      renderWithProviders(<ResellerInvoiceListPage />);

      await waitFor(() => {
        expect(screen.getByText('RINV-2611-0001')).toBeDefined();
      });

      expect(screen.getByText('YNR-2611-0002')).toBeDefined();
      expect(screen.getByText('Kavita Singhania')).toBeDefined();

      const downloadBtn = screen.getByRole('button', { name: /pdf invoice/i });
      fireEvent.click(downloadBtn);

      await waitFor(() => {
        expect(orderService.downloadInvoice).toHaveBeenCalledWith('YNR-2611-0002', 'RESELLING');
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Reselling Settings
  // ---------------------------------------------------------------------------
  describe('Reseller Settings & Configuration', () => {
    it('renders settings form and saves updated parameters', async () => {
      resellingService.getSettings.mockResolvedValue({
        data: {
          reselling: {
            enabled: true,
            invoiceMode: 'FINAL_PRICE',
            senderNameEnabled: true,
            defaultMaxMarginPercent: 40,
            priceMayExceedMrp: false,
            couponsAllowedOnResellerOrders: false,
            holdDays: 10,
            minPayout: 50000, // ₹500
            dailyOrderCap: 30,
          },
        },
      });

      resellingService.updateResellingSettings.mockResolvedValue({
        message: 'Reselling programme settings updated successfully.',
      });

      renderWithProviders(<ResellerSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText('Reselling Programme & Margin Configuration')).toBeDefined();
      });

      const saveBtn = screen.getByRole('button', { name: /save reselling settings/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(resellingService.updateResellingSettings).toHaveBeenCalledWith({
          enabled: true,
          invoiceMode: 'FINAL_PRICE',
          senderNameEnabled: true,
          defaultMaxMarginPercent: 40,
          priceMayExceedMrp: false,
          couponsAllowedOnResellerOrders: false,
          holdDays: 10,
          minPayout: 50000,
          dailyOrderCap: 30,
        });
      });
    });
  });
});

