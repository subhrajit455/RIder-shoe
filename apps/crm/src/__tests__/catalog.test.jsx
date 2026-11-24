import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, formatPaise } from '@younora/shared-ui';
import { ROLES, PERMISSIONS, ATTRIBUTE_TYPE } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { ProductListPage } from '../pages/catalog/ProductListPage';
import { TaxonomyPage } from '../pages/catalog/TaxonomyPage';
import { VariantMatrixEditor } from '../components/catalog/VariantMatrixEditor';
import { ColorMediaManager } from '../components/catalog/ColorMediaManager';
import { BulkImportModal } from '../components/catalog/BulkImportModal';
import { productService } from '../services/product.service';
import { catalogService } from '../services/catalog.service';

vi.mock('../services/product.service', () => ({
  productService: {
    listProducts: vi.fn(),
    getProduct: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    updateProductStatus: vi.fn(),
    duplicateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    exportCatalog: vi.fn(),
    downloadTemplate: vi.fn(),
    bulkImport: vi.fn(),
  },
}));

vi.mock('../services/catalog.service', () => ({
  catalogService: {
    listAudiences: vi.fn(),
    createAudience: vi.fn(),
    updateAudience: vi.fn(),
    deleteAudience: vi.fn(),
    listCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
    listSubcategories: vi.fn(),
    createSubcategory: vi.fn(),
    updateSubcategory: vi.fn(),
    deleteSubcategory: vi.fn(),
    listAttributes: vi.fn(),
    createAttribute: vi.fn(),
    updateAttribute: vi.fn(),
    deleteAttribute: vi.fn(),
    listSizeCharts: vi.fn(),
    createSizeChart: vi.fn(),
    updateSizeChart: vi.fn(),
    deleteSizeChart: vi.fn(),
    uploadImage: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {} } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Catalog Manager',
      email: 'catalog@younora.test',
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PRODUCTS_READ, PERMISSIONS.PRODUCTS_WRITE, PERMISSIONS.CATEGORIES_MANAGE],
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

describe('Phase F2: CRM Catalog & Multi-Variant Matrix', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('VariantMatrixEditor Component', () => {
    it('generates multi-variant matrix when sizes and colors are provided', () => {
      const colors = [
        { name: 'Royal Crimson', hex: '#990000', code: 'RC' },
        { name: 'Emerald', hex: '#006633', code: 'EM' },
      ];
      const onChangeMock = vi.fn();

      render(
        <VariantMatrixEditor
          colors={colors}
          variants={[]}
          onChange={onChangeMock}
          productSlug="anarkali-suit"
          canViewCost={true}
        />
      );

      expect(screen.getByText(/Variant Matrix Generator/i)).toBeDefined();
      expect(screen.getByText(/Select Garment Sizes to generate Color × Size combinations:/i)).toBeDefined();

      // Click "Select All Sizes" button
      const generateBtn = screen.getByRole('button', { name: /Select All Sizes/i });
      fireEvent.click(generateBtn);

      expect(onChangeMock).toHaveBeenCalled();
      const generated = onChangeMock.mock.calls[0][0];
      // 7 standard sizes (XS, S, M, L, XL, XXL, FREE_SIZE) x 2 colors = 14 variants
      expect(generated.length).toBe(14);
      expect(generated[0].sku).toBeDefined();
      expect(generated[0].color.name).toBe('Royal Crimson');
    });

    it('enforces cost price protection and displays warning when selling price < cost price', () => {
      const colors = [{ name: 'Gold', hex: '#d4af37', code: 'GD' }];
      const variants = [
        {
          sku: 'YNR-GD-M',
          size: 'M',
          color: colors[0],
          mrp: 1000000, // ₹10,000
          sellingPrice: 300000, // ₹3,000
          costPrice: 500000, // ₹5,000 (Loss!)
          stock: 10,
        },
      ];

      render(
        <VariantMatrixEditor
          colors={colors}
          variants={variants}
          onChange={vi.fn()}
          canViewCost={true}
        />
      );

      // Warning badge or text indicating negative margin / selling below cost
      expect(screen.getByText(/Below Cost/i)).toBeDefined();
    });

    it('allows adding and removing sizes for a particular color independently', () => {
      const colors = [
        { name: 'Pristine Ivory', hex: '#FFFFF0', code: 'IV' },
        { name: 'Ruby Red', hex: '#E0115F', code: 'RD' },
      ];
      const variants = [
        {
          sku: 'ANARKA-IV-S',
          size: 'S',
          color: colors[0],
          mrp: 49900,
          sellingPrice: 34900,
          costPrice: 15000,
          stock: 20,
        },
        {
          sku: 'ANARKA-IV-M',
          size: 'M',
          color: colors[0],
          mrp: 49900,
          sellingPrice: 34900,
          costPrice: 15000,
          stock: 20,
        },
      ];
      const onChangeMock = vi.fn();

      render(
        <VariantMatrixEditor
          colors={colors}
          variants={variants}
          onChange={onChangeMock}
          productSlug="anarkali"
          canViewCost={true}
        />
      );

      // Verify Color-Wise Size Allocation section is present
      expect(screen.getByText(/Color-Wise Size Allocation/i)).toBeDefined();

      // Find the button to add 'XL' to 'Ruby Red'
      const addXlRedBtn = screen.getByTitle('Add size XL to Ruby Red');
      fireEvent.click(addXlRedBtn);

      expect(onChangeMock).toHaveBeenCalled();
      const updatedVariants = onChangeMock.mock.calls[0][0];
      // Should now contain 3 variants: the 2 existing Pristine Ivory plus the new Ruby Red XL
      expect(updatedVariants.length).toBe(3);
      expect(updatedVariants[2].color.name).toBe('Ruby Red');
      expect(updatedVariants[2].size).toBe('XL');
      expect(updatedVariants[2].sku).toBe('ANARKA-RUB-XL');

      // Test deleting a variant via table row action
      const deleteBtn = screen.getByLabelText(/Remove Pristine Ivory \/ S/i);
      fireEvent.click(deleteBtn);

      expect(onChangeMock).toHaveBeenCalledTimes(2);
      const remainingVariants = onChangeMock.mock.calls[1][0];
      expect(remainingVariants.length).toBe(1);
      expect(remainingVariants[0].size).toBe('M');
    });
  });

  describe('ProductListPage Component', () => {
    const mockProducts = [
      {
        _id: 'prod-1',
        name: 'Zardozi Velvet Lehenga',
        slug: 'zardozi-velvet-lehenga',
        audience: { _id: 'aud-1', name: 'Women' },
        category: { _id: 'cat-1', name: 'Lehengas' },
        totalStock: 25,
        status: 'ACTIVE',
        resellingEnabled: true,
        maxResellerMarginPercent: 20,
        priceRange: { minSelling: 4500000, maxSelling: 4500000, minMrp: 6000000, maxMrp: 6000000 },
        colors: [
          {
            name: 'Ruby',
            images: [{ url: 'https://images.younora.test/lehenga.jpg', isPrimary: true }],
          },
        ],
        variants: [
          {
            sku: 'YNR-LEH-01-M',
            size: 'M',
            mrp: 6000000,
            sellingPrice: 4500000,
            costPrice: 2000000, // ₹20,000
            stock: 25,
          },
        ],
      },
    ];

    it('renders product table with title and garment rows', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: mockProducts,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      catalogService.listAudiences.mockResolvedValueOnce({ data: [] });
      catalogService.listCategories.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<ProductListPage />);

      await waitFor(() => {
        expect(screen.getByText('Zardozi Velvet Lehenga')).toBeDefined();
      });

      expect(screen.getByText('Women')).toBeDefined();
      expect(screen.getByText('Lehengas')).toBeDefined();
      expect(screen.getByText(formatPaise(4500000))).toBeDefined();
    });

    it('redacts cost price column when user lacks inventory.view-cost permission', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: mockProducts,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      catalogService.listAudiences.mockResolvedValueOnce({ data: [] });
      catalogService.listCategories.mockResolvedValueOnce({ data: [] });

      // User has only PRODUCTS_READ, not inventory.view-cost
      renderWithProviders(<ProductListPage />, {
        authValue: {
          isSuperAdmin: false,
          hasPermission: (perm) => perm === PERMISSIONS.PRODUCTS_READ,
        },
      });

      await waitFor(() => {
        expect(screen.getByText('Zardozi Velvet Lehenga')).toBeDefined();
      });

      // Cost price header must NOT be rendered
      expect(screen.queryByText(/Cost Price/i)).toBeNull();
    });

    it('reveals cost price column when user has inventory.view-cost permission or SUPER_ADMIN', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: mockProducts,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      catalogService.listAudiences.mockResolvedValueOnce({ data: [] });
      catalogService.listCategories.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<ProductListPage />, {
        authValue: {
          isSuperAdmin: true,
          hasPermission: () => true,
        },
      });

      await waitFor(() => {
        expect(screen.getByText(/Cost Price/i)).toBeDefined();
      });

      expect(screen.getByText(formatPaise(2000000))).toBeDefined();
    });

    it('expands multi-color products to display child rows with color name, thumbnail, and stock', async () => {
      const multiColorProduct = {
        _id: 'prod-multi',
        name: 'Linen Puff Sleeve Top',
        slug: 'linen-puff-sleeve-top',
        audience: { _id: 'aud-1', name: 'Women' },
        category: { _id: 'cat-1', name: 'Tops' },
        totalStock: 35,
        status: 'ACTIVE',
        resellingEnabled: true,
        priceRange: { minSelling: 34900, maxSelling: 349900, minMrp: 39900, maxMrp: 499900 },
        colors: [
          {
            name: 'Pristine Ivory',
            code: '#FAF7F2',
            batchNo: 'YNR-2611-B01',
            images: [{ url: 'https://images.younora.test/ivory.jpg' }],
            isNewArrival: false,
            isFeatured: true,
          },
          {
            name: 'Ruby Red',
            code: '#9B111E',
            batchNo: 'YNR-2611-B02',
            images: [{ url: 'https://images.younora.test/red.jpg' }],
            isNewArrival: true,
            isBestSeller: true,
          },
        ],
        variants: [
          {
            sku: 'SKU-IVORY-M',
            size: 'M',
            color: { name: 'Pristine Ivory', hex: '#FAF7F2' },
            mrp: 499900,
            sellingPrice: 349900,
            costPrice: 150000,
            stock: 20,
          },
          {
            sku: 'SKU-RED-S',
            size: 'S',
            color: { name: 'Ruby Red', hex: '#9B111E' },
            mrp: 39900,
            sellingPrice: 34900,
            costPrice: 24900,
            stock: 15,
          },
        ],
      };

      productService.listProducts.mockResolvedValueOnce({
        data: [multiColorProduct],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      catalogService.listAudiences.mockResolvedValueOnce({ data: [] });
      catalogService.listCategories.mockResolvedValueOnce({ data: [] });

      renderWithProviders(<ProductListPage />, {
        authValue: {
          isSuperAdmin: true,
          hasPermission: () => true,
        },
      });

      await waitFor(() => {
        expect(screen.getByText('Linen Puff Sleeve Top')).toBeDefined();
      });

      // Expand multi-color pill
      const expandBtn = screen.getByText('2 Colors');
      expect(expandBtn).toBeDefined();
      fireEvent.click(expandBtn);

      // Verify child rows appear showing color names, price, cost price, and stock
      await waitFor(() => {
        expect(screen.getByText('Pristine Ivory')).toBeDefined();
        expect(screen.getByText('Ruby Red')).toBeDefined();
        expect(screen.getByText(formatPaise(349900))).toBeDefined();
        expect(screen.getByText(formatPaise(34900))).toBeDefined();
        expect(screen.getByText('15')).toBeDefined();
      });
    });
  });

  describe('ColorMediaManager Component Badges', () => {
    it('manages independent badges per color option without affecting other colors', () => {
      const mockColors = [
        {
          name: 'Pristine Ivory',
          code: '#FAF7F2',
          batchNo: 'B1',
          isNewArrival: false,
          isBestSeller: false,
          isFeatured: false,
          images: [{ url: 'https://img.test/1.jpg' }],
        },
        {
          name: 'Royal Ruby',
          code: '#9B111E',
          batchNo: 'B2',
          isNewArrival: false,
          isBestSeller: false,
          isFeatured: false,
          images: [{ url: 'https://img.test/2.jpg' }],
        },
      ];

      const onChangeMock = vi.fn();
      render(
        <ToastProvider>
          <ColorMediaManager colors={mockColors} onChange={onChangeMock} />
        </ToastProvider>
      );

      // Verify color names are rendered
      expect(screen.getByText('Pristine Ivory')).toBeDefined();
      expect(screen.getByText('Royal Ruby')).toBeDefined();

      // Find badge buttons for New Arrival
      const newArrivalButtons = screen.getAllByTitle('Mark this color as New Arrival');
      expect(newArrivalButtons).toHaveLength(2);

      // Toggle New Arrival on the first color
      fireEvent.click(newArrivalButtons[0]);

      expect(onChangeMock).toHaveBeenCalledTimes(1);
      const updatedColors = onChangeMock.mock.calls[0][0];
      expect(updatedColors[0].isNewArrival).toBe(true);
      expect(updatedColors[1].isNewArrival).toBe(false);
    });
  });

  describe('TaxonomyPage Component', () => {
    it('renders tabs and allows switching to Categories and Global Attributes', async () => {
      catalogService.listAudiences.mockResolvedValue({
        data: [{ _id: 'aud-1', name: 'Women', slug: 'women', sortOrder: 1, isActive: true }],
      });
      catalogService.listCategories.mockResolvedValue({
        data: [{ _id: 'cat-1', name: 'Sarees', slug: 'sarees', audience: { name: 'Women' }, sortOrder: 1, isActive: true }],
      });
      catalogService.listSubcategories.mockResolvedValue({ data: [] });
      catalogService.listAttributes.mockResolvedValue({
        data: [{ _id: 'attr-1', type: ATTRIBUTE_TYPE.FABRIC, name: 'Mulberry Silk', value: '100% Pure', sortOrder: 1, isActive: true }],
      });
      catalogService.listSizeCharts.mockResolvedValue({ data: [] });

      renderWithProviders(<TaxonomyPage />);

      await waitFor(() => {
        expect(screen.getByText('Women')).toBeDefined();
      });

      // Switch to Categories Tab
      const tabButtons = screen.getAllByRole('button');
      const catTabBtn = tabButtons.find((btn) => btn.textContent?.includes('Categories'));
      expect(catTabBtn).toBeDefined();
      fireEvent.click(catTabBtn);

      await waitFor(() => {
        expect(screen.getByText('Sarees')).toBeDefined();
      });

      // Switch to Attributes Tab
      const attrTabBtn = tabButtons.find((btn) => btn.textContent?.includes('Global Attributes'));
      expect(attrTabBtn).toBeDefined();
      fireEvent.click(attrTabBtn);

      await waitFor(() => {
        expect(screen.getByText('Mulberry Silk')).toBeDefined();
      });
    });
  });

  describe('BulkImportModal Component', () => {
    it('renders file upload dropzone and template download trigger', () => {
      renderWithProviders(
        <BulkImportModal
          isOpen={true}
          onClose={vi.fn()}
          onImportSuccess={vi.fn()}
        />
      );

      expect(screen.getByText(/Bulk Product Import/i)).toBeDefined();
      expect(screen.getByRole('button', { name: /Download Template/i })).toBeDefined();
      expect(screen.getByText(/Click to select or drag and drop spreadsheet/i)).toBeDefined();
    });
  });
});
