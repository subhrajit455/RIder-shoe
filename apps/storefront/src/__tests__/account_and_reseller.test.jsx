import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@younora/shared-ui';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { CartProvider } from '../context/CartContext';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '../pages/auth/VerifyEmailPage';
import { AccountLayout } from '../pages/account/AccountLayout';
import { AccountProfilePage } from '../pages/account/AccountProfilePage';
import { SavedAddressesPage } from '../pages/account/SavedAddressesPage';
import { CustomerOrdersPage } from '../pages/account/CustomerOrdersPage';
import { CustomerOrderDetailPage } from '../pages/account/CustomerOrderDetailPage';
import { WishlistPage } from '../pages/account/WishlistPage';
import { CustomerNotificationsPage } from '../pages/account/CustomerNotificationsPage';
import { ReturnPolicyPage } from '../pages/ReturnPolicyPage';
import { ResellerLayout } from '../pages/reseller/ResellerLayout';
import { ResellerDashboardPage } from '../pages/reseller/ResellerDashboardPage';
import { ResellerOrdersPage } from '../pages/reseller/ResellerOrdersPage';
import { ResellerWalletPage } from '../pages/reseller/ResellerWalletPage';
import { ResellerOnboardingPage } from '../pages/reseller/ResellerOnboardingPage';
import { storefrontService } from '../services/storefront.service';

// Mock storefrontService
vi.mock('../services/storefront.service', () => ({
  storefrontService: {
    customerLogin: vi.fn(),
    customerRegister: vi.fn(),
    customerLogout: vi.fn(),
    customerForgotPassword: vi.fn(),
    customerResetPassword: vi.fn(),
    customerVerifyEmail: vi.fn(),
    getCustomerProfile: vi.fn(),
    updateCustomerProfile: vi.fn(),
    changeCustomerPassword: vi.fn(),
    listAddresses: vi.fn(),
    createAddress: vi.fn(),
    setDefaultAddress: vi.fn(),
    deleteAddress: vi.fn(),
    getCustomerOrders: vi.fn(),
    getOrder: vi.fn(),
    cancelOrder: vi.fn(),
    getOrderTrack: vi.fn(),
    downloadInvoice: vi.fn(),
    submitReview: vi.fn(),
    getWishlist: vi.fn(),
    removeFromWishlist: vi.fn(),
    getNotifications: vi.fn(),
    getUnreadNotificationsCount: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    markNotificationRead: vi.fn(),
    deleteNotification: vi.fn(),
    submitEnquiry: vi.fn(),
    getSettings: vi.fn().mockResolvedValue({
      data: {
        store: { returnPhone: '+91 98765 43210' },
        features: { reseller: true },
        reselling: { enabled: true },
      },
    }),
    getResellerProfile: vi.fn(),
    activateReseller: vi.fn(),
    applyReseller: vi.fn(),
    getResellerWallet: vi.fn(),
    getResellerOrders: vi.fn(),
    getResellerPayouts: vi.fn(),
    requestResellerPayout: vi.fn(),
  },
}));

// Mock api directly for context
vi.mock('../services/api', () => ({
  api: {
    post: vi.fn().mockImplementation((url) => {
      if (url === '/auth/customer/login') {
        return Promise.resolve({
          data: {
            user: { _id: 'cust-1', name: 'Vikram Mehta', email: 'vikram@mehta.in', resellerStatus: 'APPROVED' },
            token: 'mock-jwt-token',
          },
        });
      }
      if (url === '/auth/customer/register') {
        return Promise.resolve({
          data: {
            user: { _id: 'cust-2', name: 'Pooja Sen', email: 'pooja@sen.in', resellerStatus: 'NONE' },
            token: 'mock-jwt-token',
          },
        });
      }
      return Promise.resolve({ data: {} });
    }),
    get: vi.fn().mockImplementation((url) => {
      if (url === '/me') {
        return Promise.resolve({
          data: { _id: 'cust-1', name: 'Vikram Mehta', email: 'vikram@mehta.in', resellerStatus: 'APPROVED' },
        });
      }
      return Promise.resolve({ data: {} });
    }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
  },
  setCustomerToken: vi.fn(),
  getCustomerToken: vi.fn().mockReturnValue('mock-jwt-token'),
}));

function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <ToastProvider>
      <CustomerAuthProvider>
        <CartProvider>
          <MemoryRouter initialEntries={[route]}>
            {ui}
          </MemoryRouter>
        </CartProvider>
      </CustomerAuthProvider>
    </ToastProvider>
  );
}

describe('Phase F10: Customer Account, Reseller Portal, Reviews & Returns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  // ---------------------------------------------------------------------------
  // 1. Customer Authentication Suite
  // ---------------------------------------------------------------------------
  describe('Customer Authentication Pages', () => {
    it('renders customer login page and handles successful authentication', async () => {
      renderWithProviders(<LoginPage />, { route: '/login' });

      expect(screen.getByText('Sign In to Atelier')).toBeDefined();
      expect(screen.getByPlaceholderText('client@haute-couture.in')).toBeDefined();

      const emailInput = screen.getByPlaceholderText('client@haute-couture.in');
      const passInput = screen.getByPlaceholderText('••••••••');
      const submitBtn = screen.getByRole('button', { name: /enter atelier/i });

      fireEvent.change(emailInput, { target: { value: 'vikram@mehta.in' } });
      fireEvent.change(passInput, { target: { value: 'Password@123' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(localStorage.getItem('ynr_cust_profile')).toContain('Vikram Mehta');
      });
    });

    it('renders register page and validates form fields', async () => {
      renderWithProviders(<RegisterPage />, { route: '/register' });

      expect(screen.getByText('Create Atelier Account')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText('Devina Roy'), { target: { value: 'Pooja Sen' } });
      fireEvent.change(screen.getByPlaceholderText('devina.roy@luxury.in'), { target: { value: 'pooja@sen.in' } });
      fireEvent.change(screen.getByPlaceholderText('9876543210'), { target: { value: '9876543210' } });
      fireEvent.change(screen.getByPlaceholderText('Min 8 chars'), { target: { value: 'Password@123' } });
      fireEvent.change(screen.getByPlaceholderText('Repeat password'), { target: { value: 'Password@123' } });
      
      const agreeBox = screen.getByRole('checkbox');
      fireEvent.click(agreeBox);

      const submitBtn = screen.getByRole('button', { name: /complete registration/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(localStorage.getItem('ynr_cust_profile')).toContain('Pooja Sen');
      });
    });

    it('renders forgot password page and avoids email enumeration', async () => {
      storefrontService.customerForgotPassword.mockResolvedValueOnce({ success: true });

      renderWithProviders(<ForgotPasswordPage />, { route: '/forgot-password' });

      expect(screen.getByText('Forgot Password')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText('client@haute-couture.in'), {
        target: { value: 'client@atelier.in' },
      });
      fireEvent.click(screen.getByRole('button', { name: /send recovery instructions/i }));

      await waitFor(() => {
        expect(screen.getByText('Instructions Dispatched')).toBeDefined();
      });
    });

    it('renders reset password page and submits new passkey', async () => {
      storefrontService.customerResetPassword.mockResolvedValueOnce({ success: true });

      renderWithProviders(<ResetPasswordPage />, { route: '/reset-password?token=valid-test-token' });

      expect(screen.getByText('Set New Password')).toBeDefined();

      const passInputs = screen.getAllByPlaceholderText('••••••••');
      fireEvent.change(passInputs[0], { target: { value: 'NewSecret@123' } });
      fireEvent.change(passInputs[1], { target: { value: 'NewSecret@123' } });

      fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

      await waitFor(() => {
        expect(storefrontService.customerResetPassword).toHaveBeenCalledWith({
          token: 'valid-test-token',
          password: 'NewSecret@123',
        });
      });
    });

    it('verifies customer email when valid token is present', async () => {
      storefrontService.customerVerifyEmail.mockResolvedValueOnce({ success: true });

      renderWithProviders(<VerifyEmailPage />, { route: '/verify-email?token=email-token-123' });

      await waitFor(() => {
        expect(screen.getByText('Email Verified Successfully')).toBeDefined();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Customer Account Portal Suite
  // ---------------------------------------------------------------------------
  describe('Customer Account Portal Pages', () => {
    beforeEach(() => {
      localStorage.setItem(
        'ynr_cust_profile',
        JSON.stringify({
          _id: 'cust-1',
          name: 'Vikram Mehta',
          email: 'vikram@mehta.in',
          phone: '9123456789',
          isReseller: true,
          resellerStatus: 'APPROVED',
        })
      );
    });

    it('renders account layout with verified reseller badge and navigation', () => {
      renderWithProviders(
        <Routes>
          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<div>Account Index</div>} />
          </Route>
        </Routes>,
        { route: '/account' }
      );

      expect(screen.getByText('Vikram Mehta')).toBeDefined();
      expect(screen.getByText('Verified Reseller')).toBeDefined();
      expect(screen.getAllByText('My Profile').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Saved Addresses').length).toBeGreaterThan(0);
      expect(screen.getAllByText('My Orders & Tracking').length).toBeGreaterThan(0);
    });

    it('renders customer profile details and password form in profile page', async () => {
      renderWithProviders(<AccountProfilePage />);

      expect(screen.getByText('Personal Profile Details')).toBeDefined();
      expect(screen.getByText('Update Atelier Password')).toBeDefined();
    });

    it('loads and displays saved addresses in dedicated saved addresses page', async () => {
      storefrontService.listAddresses.mockResolvedValueOnce({
        data: [
          {
            _id: 'addr-101',
            name: 'Priya Sharma',
            phone: '9876543210',
            addressLine1: 'Villa 12, Palm Meadows',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560066',
            isDefault: true,
          },
        ],
      });

      renderWithProviders(<SavedAddressesPage />);

      await waitFor(() => {
        expect(screen.getByText('Priya Sharma')).toBeDefined();
        expect(screen.getByText(/Villa 12, Palm Meadows/)).toBeDefined();
        expect(screen.getByText('DEFAULT')).toBeDefined();
      });
    });

    it('displays customer orders list with Rule 7 paise formatting and invoice button', async () => {
      storefrontService.getCustomerOrders.mockResolvedValueOnce({
        orders: [
          {
            orderNo: 'YNR-2611-00001',
            orderStatus: 'DELIVERED',
            grandTotal: 999900, // 9,999 Rupees in paise
            createdAt: '2026-11-14T10:00:00Z',
            items: [
              {
                title: 'Royal Chanderi Silk Anarkali',
                quantity: 1,
                size: 'M',
                price: 999900,
                batchNo: 'YNR-2611-WMN-0001',
              },
            ],
          },
        ],
      });

      renderWithProviders(<CustomerOrdersPage />);

      await waitFor(() => {
        expect(screen.getByText('YNR-2611-00001')).toBeDefined();
        expect(screen.getAllByText(/9,999/).length).toBeGreaterThan(0);
        expect(screen.getByText('Delivered')).toBeDefined();
        expect(screen.getByText('Batch: YNR-2611-WMN-0001')).toBeDefined();
      });
    });

    it('renders customer order detail with journey tracker and review modal', async () => {
      storefrontService.getOrder.mockResolvedValueOnce({
        data: {
          _id: 'ord-1',
          orderNo: 'YNR-2611-00001',
          orderStatus: 'DELIVERED',
          grandTotal: 999900,
          subtotal: 892768,
          taxAmount: 107132,
          shippingFee: 0,
          createdAt: '2026-11-14T10:00:00Z',
          shippingAddress: {
            name: 'Vikram Mehta',
            phone: '9123456789',
            addressLine1: '42 Marine Drive',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400020',
          },
          items: [
            {
              productId: 'prod-001',
              title: 'Royal Chanderi Silk Anarkali',
              quantity: 1,
              size: 'M',
              price: 999900,
              batchNo: 'YNR-2611-WMN-0001',
            },
          ],
        },
      });
      storefrontService.getOrderTrack.mockResolvedValueOnce({
        data: {
          courier: 'Bigship Premium',
          awb: 'BS123456789',
          trackingUrl: 'https://track.example.com/BS123456789',
        },
      });

      renderWithProviders(
        <Routes>
          <Route path="/account/orders/:orderNo" element={<CustomerOrderDetailPage />} />
        </Routes>,
        { route: '/account/orders/YNR-2611-00001' }
      );

      await waitFor(() => {
        expect(screen.getByText('Order YNR-2611-00001')).toBeDefined();
        expect(screen.getByText('Consignment Journey')).toBeDefined();
        expect(screen.getByText('Write Review')).toBeDefined();
      });

      // Open Verified Review Modal
      fireEvent.click(screen.getByText('Write Review'));
      expect(screen.getByText('Write Verified Product Review')).toBeDefined();

      const commentInput = screen.getByPlaceholderText(/share details about the fabric/i);
      fireEvent.change(commentInput, { target: { value: 'Exquisite silk and perfect fitting' } });

      storefrontService.submitReview.mockResolvedValueOnce({ success: true });
      fireEvent.click(screen.getByRole('button', { name: /post verified review/i }));

      await waitFor(() => {
        expect(storefrontService.submitReview).toHaveBeenCalledWith(
          expect.objectContaining({
            orderId: 'ord-1',
            productId: 'prod-001',
            comment: 'Exquisite silk and perfect fitting',
          })
        );
      });
    });

    it('hides Cancel Order and Concierge Return actions and displays support guidance with verified phone from settings', async () => {
      storefrontService.getOrder.mockResolvedValueOnce({
        data: {
          _id: 'ord-confirmed-1',
          orderNo: 'YNR-2611-00051',
          orderStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          paymentMethod: 'ONLINE',
          createdAt: new Date().toISOString(),
          grandTotal: 1500000,
          paidAmount: 1500000,
          dueAmount: 0,
          shippingAddress: {
            name: 'Meera Nair',
            line1: '12 Heritage Lane',
            city: 'Jaipur',
            state: 'Rajasthan',
            pincode: '302001',
            phone: '9876500000',
          },
          items: [
            {
              _id: 'item-1',
              productId: 'prod-001',
              title: 'Royal Chanderi Silk Anarkali',
              qty: 1,
              size: 'M',
              color: { name: 'Emerald' },
              lineTotal: 1500000,
            },
          ],
        },
      });
      storefrontService.getOrderTrack.mockResolvedValueOnce({
        data: {
          courier: 'BigShip Direct (Draft)',
          trackingUrl: 'https://api.bigship.direct/api/outbound/track-order?CustomGlobalOrderId=679718869',
        },
      });
      storefrontService.getSettings = vi.fn().mockResolvedValueOnce({
        data: {
          store: {
            supportPhone: '+91 98765 43210',
          },
        },
      });

      renderWithProviders(
        <Routes>
          <Route path="/account/orders/:orderNo" element={<CustomerOrderDetailPage />} />
        </Routes>,
        { route: '/account/orders/YNR-2611-00051' }
      );

      await waitFor(() => {
        expect(screen.getByText('Order YNR-2611-00051')).toBeDefined();
      });

      // Cancel Order, Concierge Return, Lodge Online, and Live Tracking must not exist
      expect(screen.queryByRole('button', { name: /cancel order/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /concierge return/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /lodge online/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /live tracking/i })).toBeNull();

      // Courier info and progress timeline remain visible
      expect(screen.getByText(/BigShip Direct \(Draft\)/i)).toBeDefined();
      expect(screen.getByText('Consignment Journey')).toBeDefined();

      // Print Invoice & Tax Invoice (PDF) remain available
      expect(screen.getByRole('button', { name: /print invoice/i })).toBeDefined();
      expect(screen.getByRole('button', { name: /tax invoice \(pdf\)/i })).toBeDefined();

      // Support guidance & clickable tel: link from settings
      expect(
        screen.getAllByText(
          /Need help with your order\? For cancellation or return assistance, please contact our customer support team\./i
        ).length
      ).toBeGreaterThan(0);

      await waitFor(() => {
        const telLinks = screen.getAllByRole('link', { name: /\+91 98765 43210/i });
        expect(telLinks.length).toBeGreaterThan(0);
        expect(telLinks[0].getAttribute('href')).toBe('tel:+919876543210');
      });
    });

    it('renders customer wishlist and supports moving item to bag', async () => {
      storefrontService.getWishlist.mockResolvedValueOnce({
        data: [
          {
            _id: 'w-1',
            productId: 'prod-001',
            product: {
              _id: 'prod-001',
              name: 'Royal Chanderi Silk Anarkali',
              slug: 'royal-chanderi-silk-anarkali',
              brand: 'Younora Atelier',
              fabric: 'Chanderi Silk',
              priceRange: { min: 999900, max: 1499900 },
            },
          },
        ],
      });
      storefrontService.removeFromWishlist.mockResolvedValueOnce({ success: true });

      renderWithProviders(<WishlistPage />);

      await waitFor(() => {
        expect(screen.getByText('Royal Chanderi Silk Anarkali')).toBeDefined();
        expect(screen.getByText('Move to Bag')).toBeDefined();
      });

      fireEvent.click(screen.getByText('Move to Bag'));

      await waitFor(() => {
        expect(storefrontService.removeFromWishlist).toHaveBeenCalledWith('prod-001');
      });
    });

    it('renders in-app notifications and marks all as read', async () => {
      storefrontService.getNotifications.mockResolvedValueOnce({
        data: [
          {
            _id: 'notif-1',
            title: 'Garment Dispatched',
            message: 'Your Anarkali has been handed over to Bigship.',
            isRead: false,
            createdAt: '2026-11-14T10:00:00Z',
          },
        ],
      });
      storefrontService.markAllNotificationsRead.mockResolvedValueOnce({ success: true });

      renderWithProviders(<CustomerNotificationsPage />);

      await waitFor(() => {
        expect(screen.getByText('Garment Dispatched')).toBeDefined();
        expect(screen.getByText('1 Unread')).toBeDefined();
      });

      fireEvent.click(screen.getByText(/mark all read/i));

      await waitFor(() => {
        expect(storefrontService.markAllNotificationsRead).toHaveBeenCalled();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Concierge Return Desk
  // ---------------------------------------------------------------------------
  describe('Concierge Return Desk', () => {
    it('renders 7-day policy and lodges return enquiry with order prefill', async () => {
      storefrontService.submitEnquiry.mockResolvedValueOnce({ success: true });

      renderWithProviders(<ReturnPolicyPage />, { route: '/returns?orderNo=YNR-2611-00001' });

      expect(screen.getByText('Concierge Returns & Exchanges')).toBeDefined();
      expect(screen.getByDisplayValue('YNR-2611-00001')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText('Pooja Sen'), { target: { value: 'Vikram Mehta' } });
      fireEvent.change(screen.getByPlaceholderText('pooja.sen@atelier.in'), { target: { value: 'vikram@mehta.in' } });
      fireEvent.change(screen.getByPlaceholderText(/please specify which garment needs alteration/i), {
        target: { value: 'Size M is slightly tight, request exchange to Size L.' },
      });

      fireEvent.click(screen.getByRole('button', { name: /submit concierge return request/i }));

      await waitFor(() => {
        expect(storefrontService.submitEnquiry).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Vikram Mehta',
            email: 'vikram@mehta.in',
            subject: expect.stringContaining('YNR-2611-00001'),
          })
        );
        expect(screen.getByText('Concierge Request Received')).toBeDefined();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Dedicated Reseller Panel Suite
  // ---------------------------------------------------------------------------
  describe('Reseller Partner Portal', () => {
    beforeEach(() => {
      localStorage.setItem(
        'ynr_cust_profile',
        JSON.stringify({
          _id: 'cust-1',
          name: 'Vikram Mehta',
          email: 'vikram@mehta.in',
          resellerStatus: 'APPROVED',
          isReseller: true,
          resellerCode: 'VIKRAM-YNR-77',
          resellerBusinessName: 'Mehta Luxury Silks',
        })
      );
      storefrontService.getResellerProfile.mockResolvedValue({
        data: {
          resellerCode: 'VIKRAM-YNR-77',
          businessName: 'Mehta Luxury Silks',
          status: 'APPROVED',
        },
      });
    });

    it('renders reseller dashboard with 4 financial KPIs formatted in paise (Rule 7)', async () => {
      storefrontService.getResellerWallet.mockResolvedValueOnce({
        data: {
          balances: {
            availableBalance: 150000, // ₹1,500
            pendingBalance: 50000,   // ₹500
            totalEarned: 200000,     // ₹2,000
            totalWithdrawn: 0,
          },
        },
      });
      storefrontService.getResellerOrders.mockResolvedValueOnce({
        data: [
          {
            orderNo: 'YNR-2611-00001',
            wholesalePrice: 800000, // ₹8,000
            finalPrice: 950000,     // ₹9,500
            resellerMargin: 150000, // ₹1,500
            marginStatus: 'AVAILABLE',
            createdAt: '2026-11-14T10:00:00Z',
          },
        ],
      });

      renderWithProviders(<ResellerDashboardPage />);

      await waitFor(() => {
        expect(screen.getAllByText(/1,500/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/2,000/).length).toBeGreaterThan(0);
        expect(screen.getAllByText('AVAILABLE').length).toBeGreaterThan(0);
        expect(screen.getAllByText('YNR-2611-00001').length).toBeGreaterThan(0);
      });
    });

    it('renders reseller orders desk with margin clearance and retail invoice button', async () => {
      storefrontService.getResellerOrders.mockResolvedValueOnce({
        data: [
          {
            orderNo: 'YNR-2611-00002',
            wholesalePrice: 600000,
            finalPrice: 750000,
            resellerMargin: 150000,
            marginStatus: 'PENDING',
            orderStatus: 'DELIVERED',
            shippingAddress: { name: 'Sunita Rao' },
            createdAt: '2026-11-14T10:00:00Z',
          },
        ],
      });

      renderWithProviders(<ResellerOrdersPage />);

      await waitFor(() => {
        expect(screen.getAllByText('YNR-2611-00002').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Sunita Rao').length).toBeGreaterThan(0);
        expect(screen.getAllByText('7-DAY HOLD').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Client Invoice').length).toBeGreaterThan(0);
      });
    });

    it('renders wallet ledger and requests payout with validation', async () => {
      storefrontService.getResellerWallet.mockResolvedValue({
        data: {
          balances: {
            availableBalance: 100000, // ₹1,000 in paise
            pendingBalance: 0,
            totalEarned: 100000,
            totalWithdrawn: 0,
          },
          transactions: [
            {
              type: 'CREDIT',
              amount: 100000,
              runningBalance: 100000,
              description: 'Margin settlement for YNR-2611-00001',
              referenceNo: 'YNR-2611-00001',
              createdAt: '2026-11-14T10:00:00Z',
            },
          ],
        },
      });
      storefrontService.getResellerPayouts.mockResolvedValue({
        data: [],
      });
      storefrontService.getResellerProfile.mockResolvedValueOnce({
        data: {
          hasBankDetails: true,
          hasUpiDetails: false,
          payoutDetails: {
            accountHolderName: 'Kavya Nair',
            accountNumber: '******5566',
            ifsc: 'SBIN0001234',
          },
        },
      });
      storefrontService.requestResellerPayout.mockResolvedValueOnce({
        data: { payoutNo: 'PO-001', status: 'REQUESTED' },
      });

      renderWithProviders(<ResellerWalletPage />);

      await waitFor(() => {
        expect(screen.getAllByText(/1,000/).length).toBeGreaterThan(0);
        expect(screen.getAllByText('Margin settlement for YNR-2611-00001').length).toBeGreaterThan(0);
      });

      // Open Payout Modal
      fireEvent.click(screen.getByRole('button', { name: /request payout/i }));
      expect(screen.getByText('Withdrawal Amount (in INR ₹) *')).toBeDefined();

      const amountInput = screen.getByPlaceholderText('500');
      fireEvent.change(amountInput, { target: { value: '800' } }); // ₹800 -> 80,000 paise

      fireEvent.click(screen.getByRole('button', { name: /confirm withdrawal/i }));

      await waitFor(() => {
        expect(storefrontService.requestResellerPayout).toHaveBeenCalledWith({
          amount: 80000, // Converted to paise!
          payoutMethod: 'BANK',
          notes: undefined,
        });
      });
    });

    it('supports onboarding and updating reseller banking credentials', async () => {
      storefrontService.applyReseller.mockResolvedValueOnce({ success: true });
      storefrontService.activateReseller.mockResolvedValueOnce({ success: true });

      renderWithProviders(<ResellerOnboardingPage />);

      expect(screen.getByText('Reseller Verification & Payout Settings')).toBeDefined();

      fireEvent.change(screen.getByPlaceholderText('HDFC Bank'), { target: { value: 'ICICI Bank' } });
      fireEvent.change(screen.getByPlaceholderText('50100234567890'), { target: { value: '123456789012' } });
      fireEvent.change(screen.getByPlaceholderText('HDFC0001234'), { target: { value: 'ICIC0001234' } });

      fireEvent.click(screen.getByRole('button', { name: /save reseller credentials/i }));

      await waitFor(() => {
        expect(storefrontService.applyReseller).toHaveBeenCalledWith(
          expect.objectContaining({
            businessName: expect.any(String),
            payoutDetails: expect.objectContaining({
              bankName: 'ICICI Bank',
              accountNumber: '123456789012',
              ifsc: 'ICIC0001234',
            }),
          })
        );
      });
    });
  });
});

