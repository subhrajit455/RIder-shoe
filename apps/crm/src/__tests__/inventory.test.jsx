import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, formatPaise } from '@younora/shared-ui';
import { ROLES, PERMISSIONS, BATCH_STATUS, ADJUSTMENT_REASON } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { BatchListPage } from '../pages/inventory/BatchListPage';
import { BatchDetailPage } from '../pages/inventory/BatchDetailPage';
import { ReceiveStockPage } from '../pages/inventory/ReceiveStockPage';
import { StockAdjustmentsPage } from '../pages/inventory/StockAdjustmentsPage';
import { GlobalBatchSearchModal } from '../components/inventory/GlobalBatchSearchModal';
import { inventoryService } from '../services/inventory.service';
import { productService } from '../services/product.service';

vi.mock('../services/inventory.service', () => ({
  inventoryService: {
    listBatches: vi.fn(),
    getBatch: vi.fn(),
    createBatch: vi.fn(),
    receiveIntoBatch: vi.fn(),
    updateBatchStatus: vi.fn(),
    searchBatches: vi.fn(),
    downloadReceiveTemplate: vi.fn(),
    importStockReceipts: vi.fn(),
    adjustStock: vi.fn(),
    listMovements: vi.fn(),
    listLowStock: vi.fn(),
    getBatchWiseReport: vi.fn(),
  },
}));

vi.mock('../services/product.service', () => ({
  productService: {
    listProducts: vi.fn(),
    getProduct: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {} } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Inventory Manager',
      email: 'inventory@younora.test',
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.INVENTORY_WRITE,
        PERMISSIONS.INVENTORY_MANAGE,
        PERMISSIONS.BATCHES_SEARCH,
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
          <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Phase F3: CRM Inventory & FIFO Batches', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockBatch = {
    _id: 'batch-001',
    batchNo: 'YN-2026-B001',
    receivedOn: '2026-11-10T10:00:00.000Z',
    status: BATCH_STATUS.ACTIVE,
    unitsReceived: 50,
    unitsAvailable: 42,
    unitsAllocated: 8,
    unitsDamaged: 0,
    costPerUnit: 2500000, // ₹25,000 (Rule 7: integer paise)
    supplier: {
      name: 'Varanasi Master Weavers',
      ref: 'INV-VMW-901',
    },
    product: {
      _id: 'prod-1',
      name: 'Banarasi Katan Silk Saree',
      slug: 'banarasi-katan-silk-saree',
      category: { name: 'Handloom Sarees' },
      audience: { name: 'Women' },
      colors: [{ images: [{ url: 'https://images.younora.test/saree.jpg' }] }],
    },
    items: [
      {
        _id: 'item-1',
        qtyReceived: 50,
        qtyAllocated: 8,
        qtyAvailable: 42,
        qtyDamaged: 0,
        costPerUnit: 2500000,
        variant: {
          _id: 'var-1',
          sku: 'YNR-SAR-KAT-RED-FS',
          size: 'FREE_SIZE',
          colorName: 'Crimson Red',
        },
      },
    ],
  };

  describe('BatchListPage Component', () => {
    it('renders batch list table with batch numbers, linked garments and availability', async () => {
      inventoryService.listBatches.mockResolvedValueOnce({
        data: [mockBatch],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      productService.listProducts.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<BatchListPage />);

      await waitFor(() => {
        expect(screen.getByText('YN-2026-B001')).toBeDefined();
      });

      expect(screen.getByText('Banarasi Katan Silk Saree')).toBeDefined();
      expect(screen.getByText('Varanasi Master Weavers')).toBeDefined();
      expect(screen.getByText('ACTIVE')).toBeDefined();
    });

    it('redacts cost per unit column when user lacks inventory.view-cost permission', async () => {
      inventoryService.listBatches.mockResolvedValueOnce({
        data: [mockBatch],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      productService.listProducts.mockResolvedValueOnce({ data: [] });

      // User has only INVENTORY_READ, no view-cost permission
      renderWithProviders(<BatchListPage />, {
        authValue: {
          isSuperAdmin: false,
          hasPermission: (perm) => perm === PERMISSIONS.INVENTORY_READ,
        },
      });

      await waitFor(() => {
        expect(screen.getByText('YN-2026-B001')).toBeDefined();
      });

      // Cost column header must NOT be rendered
      expect(screen.queryByText(/Cost \/ Unit/i)).toBeNull();
    });

    it('reveals cost per unit column when user has inventory.view-cost permission or SUPER_ADMIN', async () => {
      inventoryService.listBatches.mockResolvedValueOnce({
        data: [mockBatch],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      productService.listProducts.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<BatchListPage />, {
        authValue: {
          isSuperAdmin: true,
          hasPermission: () => true,
        },
      });

      await waitFor(() => {
        expect(screen.getByText('YN-2026-B001')).toBeDefined();
      });

      expect(screen.getByText(/Cost \/ Unit/i)).toBeDefined();
      expect(screen.getByText(formatPaise(2500000))).toBeDefined();
    });
  });

  describe('BatchDetailPage Component', () => {
    it('renders linked garment thumbnail, supplier provenance, and per-variant breakdown', async () => {
      inventoryService.getBatch.mockResolvedValueOnce({
        data: mockBatch,
      });

      renderWithProviders(<BatchDetailPage />);

      await waitFor(() => {
        expect(screen.getByText('YN-2026-B001')).toBeDefined();
      });

      expect(screen.getByText('Banarasi Katan Silk Saree')).toBeDefined();
      expect(screen.getByText('Varanasi Master Weavers')).toBeDefined();
      expect(screen.getByText('YNR-SAR-KAT-RED-FS')).toBeDefined();
      expect(screen.getByText('Crimson Red')).toBeDefined();
    });
  });

  describe('ReceiveStockPage Component', () => {
    const mockProductWithVariants = {
      _id: 'prod-10',
      name: 'Zardozi Velvet Sherwani',
      variants: [
        {
          _id: 'var-101',
          sku: 'YNR-SHER-VEL-40',
          size: '40',
          colorName: 'Royal Black',
          stock: 5,
          costPrice: 1800000,
        },
      ],
    };

    it('loads garment variants and prepares receipt allocation grid', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: [mockProductWithVariants],
      });
      productService.getProduct.mockResolvedValueOnce({
        data: mockProductWithVariants,
      });

      renderWithProviders(<ReceiveStockPage />);

      await waitFor(() => {
        expect(screen.getByText('Receive Stock into FIFO Batch')).toBeDefined();
      });

      // Select the product
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: 'prod-10' } });

      await waitFor(() => {
        expect(screen.getByText('YNR-SHER-VEL-40')).toBeDefined();
      });

      expect(screen.getByText('Royal Black')).toBeDefined();
    });
  });

  describe('StockAdjustmentsPage Component', () => {
    it('renders adjustment desk with direction toggle and mandatory audit note input', async () => {
      productService.listProducts.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<StockAdjustmentsPage />);

      await waitFor(() => {
        expect(screen.getByText('Stock Adjustments Desk')).toBeDefined();
      });

      expect(screen.getByText(/Deduct Stock/i)).toBeDefined();
      expect(screen.getByText(/Add Stock/i)).toBeDefined();
      expect(screen.getByText(/Audit Reason Code/i)).toBeDefined();
    });
  });

  describe('GlobalBatchSearchModal Component', () => {
    it('searches and renders batch card with units sold and lineage navigation link', async () => {
      inventoryService.searchBatches.mockResolvedValueOnce({
        data: mockBatch,
      });

      renderWithProviders(
        <GlobalBatchSearchModal
          isOpen={true}
          onClose={vi.fn()}
          initialQuery="YN-2026-B001"
        />
      );

      await waitFor(() => {
        expect(screen.getByText('YN-2026-B001')).toBeDefined();
      });

      expect(screen.getByText('Banarasi Katan Silk Saree')).toBeDefined();
      expect(screen.getByText('View Full Lineage')).toBeDefined();
    });
  });
});

