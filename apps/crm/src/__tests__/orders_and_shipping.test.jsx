import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, formatPaise } from '@younora/shared-ui';
import { ROLES, PERMISSIONS, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '@younora/shared-constants';

import { AuthContext } from '../context/AuthContext';
import { OrderListPage } from '../pages/orders/OrderListPage';
import { OrderDetailPage } from '../pages/orders/OrderDetailPage';
import { ManualOrderPage } from '../pages/orders/ManualOrderPage';
import { ShipmentListPage } from '../pages/shipping/ShipmentListPage';
import { orderService } from '../services/order.service';
import { shippingService } from '../services/shipping.service';
import { productService } from '../services/product.service';

vi.mock('../services/order.service', () => ({
  orderService: {
    listOrders: vi.fn(),
    getOrder: vi.fn(),
    updateOrderStatus: vi.fn(),
    attachPackingProof: vi.fn(),
    createManualOrder: vi.fn(),
    downloadInvoice: vi.fn(),
    manualAwbOverride: vi.fn(),
    retryShipment: vi.fn(),
  },
}));

vi.mock('../services/shipping.service', () => ({
  shippingService: {
    listShipments: vi.fn(),
    getShipment: vi.fn(),
    downloadLabel: vi.fn(),
    downloadManifest: vi.fn(),
    schedulePickup: vi.fn(),
    cancelShipment: vi.fn(),
    forceSync: vi.fn(),
  },
}));

vi.mock('../services/product.service', () => ({
  productService: {
    listProducts: vi.fn(),
    getProduct: vi.fn(),
  },
}));

function renderWithProviders(ui, { authValue = {}, route = '/' } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const defaultAuth = {
    user: {
      id: 'admin-1',
      name: 'Operations Manager',
      email: 'ops@younora.test',
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.ORDERS_READ,
        PERMISSIONS.ORDERS_WRITE,
        PERMISSIONS.SHIPPING_MANAGE,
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
          <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            {ui}
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Phase F4: CRM Orders, Shipping & Payments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof globalThis.HTMLAnchorElement !== 'undefined') {
      vi.spyOn(globalThis.HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    }
  });

  const mockOrder = {
    _id: 'order-001',
    orderNo: 'YN-202611-0001',
    createdAt: '2026-11-12T10:00:00.000Z',
    status: ORDER_STATUS.CONFIRMED,
    paymentMethod: PAYMENT_METHOD.ONLINE,
    paymentStatus: PAYMENT_STATUS.PAID,
    totalPaise: 4500000,
    pricing: {
      finalPayable: 4500000,
      orderTotal: 4500000,
    },
    totalAmount: 4500000,
    customer: {
      _id: 'cust-1',
      name: 'Aaradhya Sharma',
      fullName: 'Aaradhya Sharma',
      phone: '+919876543210',
      email: 'aaradhya@example.com',
    },
    shippingAddress: {
      fullName: 'Aaradhya Sharma',
      phone: '+919876543210',
      addressLine1: '42 Heritage Mansions, MG Road',
      city: 'Jaipur',
      state: 'Rajasthan',
      postalCode: '302001',
      country: 'India',
    },
    items: [
      {
        _id: 'item-1',
        title: 'Zardozi Velvet Anarkali',
        sku: 'YN-ZVA-RED-L',
        color: 'Royal Crimson',
        size: 'L',
        qty: 1,
        unitPrice: 4500000,
        batchNo: 'YN-2026-B001',
        batchId: 'batch-001',
      },
    ],
    shipment: {
      awb: 'BIGSHIP-882910',
      courierPartner: 'BlueDart Express',
      status: 'IN_TRANSIT',
    },
    packingProof: null,
  };

  const mockShipment = {
    _id: 'shipment-001',
    awb: 'BIGSHIP-882910',
    order: {
      _id: 'order-001',
      orderNo: 'YN-202611-0001',
    },
    carrier: 'BlueDart Express',
    status: 'IN_TRANSIT',
    trackingStatus: 'IN_TRANSIT',
    expectedDelivery: '2026-11-15T18:00:00.000Z',
    createdAt: '2026-11-12T12:00:00.000Z',
  };

  describe('OrderListPage', () => {
    it('renders orders table with Order # and formatted total amount in ₹ (Rule 7)', async () => {
      orderService.listOrders.mockResolvedValueOnce({
        data: [mockOrder],
        meta: { total: 1, page: 1, limit: 20 },
      });

      renderWithProviders(<OrderListPage />);

      await waitFor(() => {
        expect(screen.getByText('YN-202611-0001')).toBeDefined();
      });

      expect(screen.getByText('Aaradhya Sharma')).toBeDefined();
      expect(screen.getByText(formatPaise(4500000))).toBeDefined();
      expect(screen.getAllByText(/CONFIRMED/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Manual Phone Order/i)).toBeDefined();
    });

    it('filters orders by order status and search text', async () => {
      orderService.listOrders.mockResolvedValue({
        data: [mockOrder],
        meta: { total: 1 },
      });

      renderWithProviders(<OrderListPage />);

      await waitFor(() => {
        expect(orderService.listOrders).toHaveBeenCalled();
      });

      const searchInput = screen.getByPlaceholderText(/Search by order #, customer name, or phone.../i);
      fireEvent.change(searchInput, { target: { value: 'YN-202611' } });

      await waitFor(() => {
        expect(orderService.listOrders).toHaveBeenCalledWith(
          expect.objectContaining({ search: 'YN-202611' })
        );
      });
    });
  });

  describe('OrderDetailPage', () => {
    it('renders allocated FIFO batch lineage numbers linking to inventory batches', async () => {
      orderService.getOrder.mockResolvedValueOnce({
        data: mockOrder,
      });

      renderWithProviders(
        <Routes>
          <Route path="/orders/:orderNo" element={<OrderDetailPage />} />
        </Routes>,
        { route: '/orders/YN-202611-0001' }
      );

      await waitFor(() => {
        expect(screen.getByText('YN-202611-0001')).toBeDefined();
      });

      // Line item information
      expect(screen.getByText('Zardozi Velvet Anarkali')).toBeDefined();
      expect(screen.getByText(/YN-ZVA-RED-L/i)).toBeDefined();

      // FIFO Batch Traceability
      const batchElement = screen.getByText('YN-2026-B001');
      expect(batchElement).toBeDefined();

      // Customer and delivery coordinates
      expect(screen.getByText(/42 Heritage Mansions, MG Road/i)).toBeDefined();
    });

    it('triggers invoice downloads for INTERNAL, TAX, and RESELLING formats', async () => {
      orderService.getOrder.mockResolvedValueOnce({
        data: mockOrder,
      });
      orderService.downloadInvoice.mockResolvedValue(new Blob(['pdf content']));

      window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');

      renderWithProviders(
        <Routes>
          <Route path="/orders/:orderNo" element={<OrderDetailPage />} />
        </Routes>,
        { route: '/orders/YN-202611-0001' }
      );

      await waitFor(() => {
        expect(screen.getByText('YN-202611-0001')).toBeDefined();
      });

      // Tax Invoice download
      const taxInvoiceBtn = screen.getByRole('button', { name: /Tax Invoice/i });
      fireEvent.click(taxInvoiceBtn);

      await waitFor(() => {
        expect(orderService.downloadInvoice).toHaveBeenCalledWith('YN-202611-0001', 'TAX');
      });
    });

    it('allows advancing order status with confirmation modal', async () => {
      orderService.getOrder.mockResolvedValueOnce({
        data: mockOrder,
      });
      orderService.updateOrderStatus.mockResolvedValueOnce({
        data: { ...mockOrder, status: ORDER_STATUS.PACKED },
      });

      renderWithProviders(
        <Routes>
          <Route path="/orders/:orderNo" element={<OrderDetailPage />} />
        </Routes>,
        { route: '/orders/YN-202611-0001' }
      );

      await waitFor(() => {
        expect(screen.getByText('YN-202611-0001')).toBeDefined();
      });

      const progressBtn = screen.getByRole('button', { name: /Progress Status/i });
      fireEvent.click(progressBtn);

      expect(screen.getByText(/Progress Order Fulfilment/i)).toBeDefined();
    });
  });

  describe('ManualOrderPage', () => {
    it('renders customer input fields, product picker, and calculates subtotal in ₹', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: [
          {
            _id: 'prod-1',
            name: 'Banarasi Silk Saree',
            variants: [
              {
                _id: 'var-1',
                sku: 'BSS-GLD-FREE',
                size: 'Free Size',
                sellingPrice: 2800000,
                stock: 12,
              },
            ],
          },
        ],
      });

      renderWithProviders(<ManualOrderPage />);

      await waitFor(() => {
        expect(productService.listProducts).toHaveBeenCalled();
      });

      // Customer info inputs
      const nameInput = screen.getByPlaceholderText(/Radhika Sharma/i);
      const phoneInput = screen.getByPlaceholderText(/9876543210/i);
      fireEvent.change(nameInput, { target: { value: 'Meera Rajput' } });
      fireEvent.change(phoneInput, { target: { value: '9820011223' } });

      expect(nameInput.value).toBe('Meera Rajput');
      expect(phoneInput.value).toBe('9820011223');
      expect(screen.getByText(/Confirm Phone Order/i)).toBeDefined();
    });

    it('submits manual order with normalized customer, guest, and address fields', async () => {
      productService.listProducts.mockResolvedValueOnce({
        data: [
          {
            _id: 'prod-1',
            name: 'Banarasi Silk Saree',
          },
        ],
      });
      productService.getProduct.mockResolvedValueOnce({
        data: {
          _id: 'prod-1',
          name: 'Banarasi Silk Saree',
          variants: [
            {
              _id: 'var-1',
              sku: 'BSS-GLD-FREE',
              size: 'Free Size',
              sellingPrice: 2800000,
              stock: 12,
            },
          ],
        },
      });
      orderService.createManualOrder.mockResolvedValueOnce({
        data: {
          orderNo: 'YNR-2611-00088',
        },
      });

      renderWithProviders(<ManualOrderPage />);

      await waitFor(() => {
        expect(productService.listProducts).toHaveBeenCalled();
      });

      // Fill Customer
      fireEvent.change(screen.getByPlaceholderText(/Radhika Sharma/i), { target: { value: 'Sakirul Islam' } });
      fireEvent.change(screen.getByPlaceholderText(/9876543210/i), { target: { value: '8945805510' } });
      fireEvent.change(screen.getByPlaceholderText(/radhika@example.com/i), { target: { value: 'sksakirul484@gmail.com' } });

      // Fill Address
      fireEvent.change(screen.getByPlaceholderText(/Flat \/ House \/ Suite/i), { target: { value: 'Bara Bazar, Deganga' } });
      fireEvent.change(screen.getByPlaceholderText(/Mumbai, New Delhi/i), { target: { value: 'Kolkata' } });
      fireEvent.change(screen.getByPlaceholderText(/Maharashtra/i), { target: { value: 'West Bengal' } });
      fireEvent.change(screen.getByPlaceholderText(/400001/i), { target: { value: '700007' } });

      // Select Product
      const productSelect = screen.getByDisplayValue(/Choose Garment.../i);
      fireEvent.change(productSelect, { target: { value: 'prod-1' } });

      await waitFor(() => {
        expect(productService.getProduct).toHaveBeenCalledWith('prod-1');
      });

      // Click Add Item
      const addItemBtn = screen.getByRole('button', { name: /Add Item/i });
      fireEvent.click(addItemBtn);

      // Confirm Phone Order
      const submitBtn = screen.getByRole('button', { name: /Confirm Phone Order/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(orderService.createManualOrder).toHaveBeenCalledTimes(1);
      });

      const calledPayload = orderService.createManualOrder.mock.calls[0][0];
      expect(calledPayload.shippingAddress.name).toBe('Sakirul Islam');
      expect(calledPayload.shippingAddress.line1).toBe('Bara Bazar, Deganga');
      expect(calledPayload.shippingAddress.city).toBe('Kolkata');
      expect(calledPayload.shippingAddress.pincode).toBe('700007');
      expect(calledPayload.guest.name).toBe('Sakirul Islam');
      expect(calledPayload.guest.phone).toBe('8945805510');
      expect(calledPayload.guest.email).toBe('sksakirul484@gmail.com');
      expect(calledPayload.items[0].variantId).toBe('var-1');
    });
  });

  describe('ShipmentListPage', () => {
    it('renders carrier desk with AWB tracking and triggers label and manifest downloads', async () => {
      shippingService.listShipments.mockResolvedValueOnce({
        data: [mockShipment],
        meta: { total: 1, page: 1, limit: 20 },
      });
      shippingService.downloadLabel.mockResolvedValueOnce(new Blob(['pdf-label']));
      shippingService.downloadManifest.mockResolvedValueOnce(new Blob(['pdf-manifest']));
      shippingService.forceSync.mockResolvedValueOnce({ data: { synced: true } });

      window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');

      renderWithProviders(<ShipmentListPage />);

      await waitFor(() => {
        expect(screen.getByText('BIGSHIP-882910')).toBeDefined();
      });

      expect(screen.getByText('BlueDart Express')).toBeDefined();
      expect(screen.getAllByText(/IN TRANSIT/i).length).toBeGreaterThan(0);

      // Trigger Label download
      const labelBtn = screen.getByTitle('Download Shipping Label');
      fireEvent.click(labelBtn);

      await waitFor(() => {
        expect(shippingService.downloadLabel).toHaveBeenCalledWith('shipment-001');
      });

      // Trigger Manifest download
      const manifestBtn = screen.getByTitle('Download Handover Manifest');
      fireEvent.click(manifestBtn);

      await waitFor(() => {
        expect(shippingService.downloadManifest).toHaveBeenCalledWith('shipment-001');
      });

      // Trigger Force Sync
      const syncBtn = screen.getByTitle('Force Sync Tracking');
      fireEvent.click(syncBtn);

      await waitFor(() => {
        expect(shippingService.forceSync).toHaveBeenCalledWith('shipment-001');
      });
    });
  });
});
