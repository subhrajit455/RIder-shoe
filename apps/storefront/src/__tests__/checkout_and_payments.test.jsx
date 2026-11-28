import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider, TaxInvoiceView } from '@younora/shared-ui';
import { CartProvider, useCart } from '../context/CartContext';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ResellingSheet } from '../components/checkout/ResellingSheet';
import { OrderSuccessPage } from '../pages/OrderSuccessPage';
import { OrderFailedPage } from '../pages/OrderFailedPage';
import { storefrontService } from '../services/storefront.service';

// Mock storefrontService
vi.mock('../services/storefront.service', () => ({
  storefrontService: {
    previewCheckout: vi.fn(),
    placeOrder: vi.fn(),
    verifyPayment: vi.fn(),
    getOrder: vi.fn(),
    checkPincode: vi.fn(),
    applyCartCoupon: vi.fn(),
    removeCartCoupon: vi.fn(),
    listAddresses: vi.fn().mockResolvedValue([]),
    createAddress: vi.fn().mockResolvedValue({}),
    getSettings: vi.fn().mockResolvedValue({ data: { features: { reseller: true }, reselling: { enabled: true } } }),
  },
}));

const mockCartItem = {
  productId: 'prod-01',
  variantId: 'var-01',
  sku: 'YNR-ANR-001-M',
  name: 'Royal Chanderi Silk Anarkali',
  slug: 'royal-chanderi-silk-anarkali',
  image: '/anarkali-1.jpg',
  color: 'Emerald Green',
  size: 'M',
  pricePaise: 1999900, // ₹19,999 in paise
  qty: 1,
  lineTotalPaise: 1999900,
};

function renderWithAllProviders(ui) {
  return render(
    <ToastProvider>
      <CustomerAuthProvider>
        <BrowserRouter>
          <CartProvider>{ui}</CartProvider>
        </BrowserRouter>
      </CustomerAuthProvider>
    </ToastProvider>
  );
}

describe('Phase F9: Cart, Checkout, Reselling Sheet & Payments', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
    window.scrollTo = vi.fn();

    storefrontService.checkPincode.mockResolvedValue({
      serviceable: true,
      codAvailable: true,
      estimatedDays: 3,
    });

    storefrontService.previewCheckout.mockResolvedValue({
      pricing: {
        itemsTotal: 1999900,
        taxableAmount: 1785625,
        shippingFee: 0,
        codFee: 0,
        prepaidDiscount: 99995,
        payableNow: 1899905,
        codCollectAmount: 1999900,
        grandTotal: 1999900,
      },
      paymentMethod: 'ONLINE',
      warnings: [],
    });

    storefrontService.placeOrder.mockResolvedValue({
      order: {
        orderNo: 'YNR-2611-00042',
        status: 'CONFIRMED',
        payment: { method: 'COD', status: 'COD_PENDING' },
        pricing: { grandTotal: 1999900 },
        shippingAddress: {
          name: 'Vikram Mehta',
          phone: '9123456789',
          line1: '42 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400020',
        },
        items: [mockCartItem],
      },
      payment: { provider: 'COD', amount: 1999900, status: 'COD_PENDING' },
    });

    storefrontService.getOrder.mockResolvedValue({
      orderNo: 'YNR-2611-00042',
      status: 'CONFIRMED',
      payment: { method: 'ONLINE', status: 'PAID' },
      pricing: { grandTotal: 1999900 },
      shippingAddress: {
        name: 'Vikram Mehta',
        phone: '9123456789',
        line1: '42 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400020',
      },
      items: [
        {
          name: 'Royal Chanderi Silk Anarkali',
          size: 'M',
          color: 'Emerald Green',
          qty: 1,
          sellingPrice: 1999900,
        },
      ],
      reselling: {
        isResellerOrder: true,
        marginTotal: 300000, // ₹3,000 margin in paise
      },
    });
  });

  // ---------------------------------------------------------------------------
  // 1. Cart Page Experience
  // ---------------------------------------------------------------------------
  it('renders empty cart state when no items in bag', () => {
    renderWithAllProviders(<CartPage />);

    expect(screen.getByText('Your Atelier Bag is Empty')).toBeDefined();
    expect(screen.getByRole('button', { name: /explore haute couture/i })).toBeDefined();
  });

  it('renders cart items with Rule 7 paise pricing, stepper, and coupon input', () => {
    localStorage.setItem(
      'ynr_cust_profile',
      JSON.stringify({
        id: 'cust-vikram',
        name: 'Vikram Mehta',
        email: 'vikram@mehta.com',
      })
    );

    function CartPopulator() {
      const { addToCart } = useCart();
      return (
        <div>
          <button type="button" onClick={() => addToCart(mockCartItem)}>
            Add Test Item
          </button>
          <CartPage />
        </div>
      );
    }

    renderWithAllProviders(<CartPopulator />);

    // Add item to bag
    fireEvent.click(screen.getByRole('button', { name: /add test item/i }));

    expect(screen.getByText('Royal Chanderi Silk Anarkali')).toBeDefined();
    expect(screen.getAllByText('₹19,999').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/complimentary insured pan-india express shipping unlocked/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /proceed to secure checkout/i })).toBeDefined();

    // Increase item quantity
    const plusBtn = screen.getByRole('button', { name: /increase quantity/i });
    fireEvent.click(plusBtn);
    expect(screen.getByText('2')).toBeDefined();

    // Apply Coupon Code via backend API
    storefrontService.applyCartCoupon.mockResolvedValueOnce({
      couponCode: 'DIWALI20',
      pricing: {
        couponCode: 'DIWALI20',
        couponDiscount: 200000,
        discount: 200000,
        grandTotal: 3799800,
      },
      warnings: [],
    });

    const couponInput = screen.getByPlaceholderText(/e\.g\. younora10/i);
    fireEvent.change(couponInput, { target: { value: 'DIWALI20' } });
    fireEvent.click(screen.getByRole('button', { name: /apply/i }));
  });

  // ---------------------------------------------------------------------------
  // 2. Reselling Sheet (Meesho Model with Younora Styling)
  // ---------------------------------------------------------------------------
  it('toggles NO/YES reselling options, validates collection price, and calculates margin', () => {
    const handleConfirm = vi.fn();
    renderWithAllProviders(
      <ResellingSheet
        isOpen={true}
        onClose={() => {}}
        orderTotalPaise={1999900} // ₹19,999
        initialConfig={{ enabled: false, finalPricePaise: 0 }}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText('Reselling This Order?')).toBeDefined();
    expect(screen.getByText('No (Personal Order)')).toBeDefined();
    expect(screen.getByText('Yes (Reseller Order)')).toBeDefined();

    // Select YES
    fireEvent.click(screen.getByText('Yes (Reseller Order)'));

    expect(screen.getByText(/wholesale order total:/i)).toBeDefined();
    expect(screen.getByLabelText(/customer collection price/i)).toBeDefined();
    expect(screen.getByText(/statutory privacy guarantee/i)).toBeDefined();

    // Enter Final Price ₹22,999
    const priceInput = screen.getByLabelText(/customer collection price/i);
    fireEvent.change(priceInput, { target: { value: '22999' } });

    // Live margin calculated: 22,999 - 19,999 = ₹3,000
    expect(screen.getByText(/your earned margin:/i)).toBeDefined();
    expect(screen.getByText('+₹3,000')).toBeDefined();

    // Confirm & Save
    fireEvent.click(screen.getByRole('button', { name: /confirm & continue/i }));
    expect(handleConfirm).toHaveBeenCalledWith({
      enabled: true,
      finalPrice: 2299900,
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Checkout Page & Payment Selection
  // ---------------------------------------------------------------------------
  it('renders account required prompt when patron is logged out', () => {
    function UnauthCheckout() {
      const { addToCart } = useCart();
      return (
        <div>
          <button type="button" onClick={() => addToCart(mockCartItem)}>
            Populate Cart
          </button>
          <CheckoutPage />
        </div>
      );
    }

    renderWithAllProviders(<UnauthCheckout />);
    fireEvent.click(screen.getByRole('button', { name: /populate cart/i }));

    expect(screen.getByText('Account Required for Checkout')).toBeDefined();
    expect(screen.getByRole('link', { name: /sign in/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /create account/i })).toBeDefined();
  });

  it('renders checkout form, payment method cards, and completes COD order placement', async () => {
    localStorage.setItem(
      'ynr_cust_profile',
      JSON.stringify({
        id: 'cust-vikram',
        name: 'Vikram Mehta',
        email: 'vikram@mehta.com',
        phone: '9123456789',
      })
    );

    function CheckoutPopulator() {
      const { addToCart } = useCart();
      return (
        <div>
          <button type="button" onClick={() => addToCart(mockCartItem)}>
            Populate Cart
          </button>
          <CheckoutPage />
        </div>
      );
    }

    renderWithAllProviders(<CheckoutPopulator />);

    // Populate cart
    fireEvent.click(screen.getByRole('button', { name: /populate cart/i }));

    expect(screen.getByText('Delivery Coordinates & Address')).toBeDefined();
    expect(screen.getByText('Select Payment Method')).toBeDefined();

    // Check payment cards
    expect(screen.getByText('Pay Online')).toBeDefined();
    expect(screen.getByText('Cash on Delivery (COD)')).toBeDefined();

    // Wait for address form to load
    await waitFor(() => {
      expect(screen.getByLabelText(/recipient full name/i)).toBeDefined();
    });

    // Fill required delivery fields in manual address form
    fireEvent.change(screen.getByLabelText(/recipient full name/i), { target: { value: 'Vikram Mehta' } });
    fireEvent.change(screen.getByLabelText(/mobile contact/i), { target: { value: '9123456789' } });
    fireEvent.change(screen.getByLabelText(/house \/ flat no/i), { target: { value: '42 Marine Drive' } });
    fireEvent.change(screen.getByLabelText(/pin code/i), { target: { value: '400020' } });
    fireEvent.change(screen.getByLabelText(/city \/ district/i), { target: { value: 'Mumbai' } });

    // Switch to COD payment
    fireEvent.click(screen.getByText('Cash on Delivery (COD)'));

    // Wait for preview & pincode checks to resolve so button is enabled
    const placeBtn = screen.getByRole('button', { name: /confirm cash on delivery/i });
    await waitFor(() => {
      expect(placeBtn.hasAttribute('disabled')).toBe(false);
    });

    fireEvent.click(placeBtn);

    await waitFor(() => {
      expect(storefrontService.placeOrder).toHaveBeenCalled();
    });

    const callPayload = storefrontService.placeOrder.mock.calls[0][0];
    expect(callPayload.paymentMethod).toBe('COD');
    expect(callPayload.shippingAddress.name).toBe('Vikram Mehta');
    expect(callPayload.idempotencyKey).toBeDefined();
  });

  it('automatically fetches and populates saved addresses for authenticated patrons', async () => {
    const mockSavedAddresses = [
      {
        _id: 'addr-01',
        name: 'Sakirul Islam',
        phone: '9876543210',
        line1: 'Flat 4B, Park Street Mansions',
        line2: 'Near Allen Park',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700016',
        type: 'HOME',
        isDefault: true,
      },
      {
        _id: 'addr-02',
        name: 'Sakirul Office',
        phone: '9876543210',
        line1: 'Salt Lake Sector V',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700091',
        type: 'WORK',
        isDefault: false,
      },
    ];

    storefrontService.listAddresses.mockResolvedValueOnce(mockSavedAddresses);

    window.localStorage.setItem('ynr_cust_at', 'dummy-token');
    window.localStorage.setItem(
      'ynr_cust_profile',
      JSON.stringify({
        id: 'cust-01',
        name: 'Sakirul Islam',
        email: 'sakirul@domain.com',
        phone: '9876543210',
      })
    );

    function AuthenticatedCheckoutPopulator() {
      const { addToCart } = useCart();
      return (
        <div>
          <button type="button" onClick={() => addToCart(mockCartItem)}>
            Populate Cart
          </button>
          <CheckoutPage />
        </div>
      );
    }

    renderWithAllProviders(<AuthenticatedCheckoutPopulator />);

    fireEvent.click(screen.getByRole('button', { name: /populate cart/i }));

    await waitFor(() => {
      expect(storefrontService.listAddresses).toHaveBeenCalled();
      expect(screen.getByText(/Flat 4B, Park Street Mansions/)).toBeDefined();
      expect(screen.getByText('Change Address')).toBeDefined();
    });

    // Verify manual inputs are hidden when saved address is active
    expect(screen.queryByLabelText(/house \/ flat no/i)).toBeNull();

    // Click Change Address to open the selector modal
    fireEvent.click(screen.getByText('Change Address'));
    expect(screen.getByText('Select Delivery Address')).toBeDefined();

    // Click second address to switch
    fireEvent.click(screen.getByText('Sakirul Office'));

    // Verify the single address card now displays the second address
    expect(screen.getByText(/Salt Lake Sector V/)).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 4. Order Confirmation & Success Page
  // ---------------------------------------------------------------------------
  it('renders order success celebration with order number, reseller margin, and invoice link', async () => {
    renderWithAllProviders(<OrderSuccessPage />);

    await waitFor(() => {
      expect(storefrontService.getOrder).toHaveBeenCalled();
    });

    expect(screen.getByText('Thank You For Your Patronage')).toBeDefined();
    expect(screen.getByText('YNR-2611-00042')).toBeDefined();
    expect(screen.getByText('Reseller Margin Recorded')).toBeDefined();
    expect(screen.getByText('+₹3,000')).toBeDefined();
    expect(screen.getByText('Download Official GST Tax Invoice (PDF)')).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 5. Order Failed Page & Retry
  // ---------------------------------------------------------------------------
  it('renders order failed state with retry button', () => {
    renderWithAllProviders(<OrderFailedPage />);

    expect(screen.getByText('Unable to Complete Order')).toBeDefined();
    expect(screen.getByRole('button', { name: /retry payment/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /view shopping bag/i })).toBeDefined();
  });

  it('removes incompatible coupon when reseller mode is activated and displays accurate non-zero reseller margin and payable online', async () => {
    window.localStorage.setItem('ynr_cust_at', 'dummy-token');
    window.localStorage.setItem(
      'ynr_cust_profile',
      JSON.stringify({
        id: 'cust-01',
        name: 'Gopal Doe',
        email: 'gopal@domain.com',
        phone: '8765432109',
        isReseller: true,
        resellerStatus: 'APPROVED',
      })
    );

    storefrontService.getSettings.mockResolvedValue({
      data: {
        features: { reseller: true },
        reselling: { enabled: true, couponsAllowedOnResellerOrders: false },
        payments: { codEnabled: true, codAdvanceRequired: true },
      },
    });

    storefrontService.previewCheckout.mockImplementation(async (payload) => {
      if (payload.reseller?.enabled && payload.couponCode) {
        const err = new Error('Coupons cannot be applied to reseller orders');
        err.response = { data: { message: 'Coupons cannot be applied to reseller orders' } };
        throw err;
      }
      if (payload.reseller?.enabled) {
        const finalPrice = payload.reseller.finalPrice;
        const orderTotal = 1999900;
        const margin = finalPrice - orderTotal;
        return {
          pricing: {
            itemsTotal: 1999900,
            discount: 0,
            prepaidDiscount: 0,
            shippingFee: 0,
            codFee: 0,
            grandTotal: orderTotal,
            orderTotal,
            finalPrice,
            margin,
            payableNow: finalPrice,
            codCollectAmount: 0,
            reseller: {
              isResellerOrder: true,
              finalPrice,
              margin,
              marginStatus: 'PENDING',
              payableNow: finalPrice,
              codCollectAmount: 0,
            },
          },
          paymentMethod: 'ONLINE',
          warnings: [],
        };
      }
      if (payload.couponCode === 'SA20') {
        return {
          pricing: {
            itemsTotal: 1999900,
            discount: 60000,
            prepaidDiscount: 0,
            shippingFee: 0,
            codFee: 0,
            grandTotal: 1939900,
            orderTotal: 1939900,
            finalPrice: null,
            margin: 0,
            payableNow: 1939900,
            codCollectAmount: 0,
            reseller: null,
          },
          paymentMethod: 'ONLINE',
          warnings: [],
        };
      }
      return {
        pricing: {
          itemsTotal: 1999900,
          discount: 0,
          prepaidDiscount: 0,
          shippingFee: 0,
          codFee: 0,
          grandTotal: 1999900,
          orderTotal: 1999900,
          finalPrice: null,
          margin: 0,
          payableNow: 1999900,
          codCollectAmount: 0,
          reseller: null,
        },
        paymentMethod: 'ONLINE',
        warnings: [],
      };
    });

    function ResellerCouponCheckout() {
      const { addToCart } = useCart();
      return (
        <div>
          <button type="button" onClick={() => addToCart(mockCartItem)}>
            Populate Cart
          </button>
          <CheckoutPage />
        </div>
      );
    }

    renderWithAllProviders(<ResellerCouponCheckout />);

    fireEvent.click(screen.getByRole('button', { name: /populate cart/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Coupon Code')).toBeDefined();
    });

    fireEvent.change(screen.getByPlaceholderText('Coupon Code'), { target: { value: 'SA20' } });
    fireEvent.click(screen.getByRole('button', { name: /^apply$/i }));

    await waitFor(() => {
      expect(screen.getByText('Promo Coupon (SA20)')).toBeDefined();
    });

    // Open ResellingSheet and enable reselling
    fireEvent.click(screen.getByRole('button', { name: /yes|activate|set margin|resell/i }));

    await waitFor(() => {
      expect(screen.getByText(/Reselling This Order\?/i)).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: /Yes \(Reseller Order\)/i }));
    fireEvent.change(screen.getByLabelText(/Customer Collection Price/i), {
      target: { value: '20999' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Continue/i }));

    await waitFor(() => {
      expect(screen.queryByText('Promo Coupon (SA20)')).toBeNull();
      expect(screen.getByText('+₹1,000')).toBeDefined();
      expect(screen.getAllByText('₹20,999').length).toBeGreaterThan(0);
    });
  });
});

describe('Storefront TaxInvoiceView Print Layout & Payment Gateway Details', () => {
  it('renders COD order with Cash on Delivery label, omits Gateway Ref, and keeps print grid/flex classes', () => {
    const codOrder = {
      orderNo: 'YNR-2611-00101',
      createdAt: '2026-11-27T10:00:00.000Z',
      shippingAddress: {
        name: 'Vikram Mehta',
        phone: '9123456789',
        line1: '42 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400020',
      },
      payment: {
        method: 'COD',
        status: 'COD_PENDING',
        paidPaise: 0,
        duePaise: 1999900,
      },
      pricing: {
        itemsTotal: 1999900,
        taxableAmount: 1785625,
        gstTotal: 214275,
        shippingFee: 0,
        grandTotal: 1999900,
        paidAmount: 0,
        dueAmount: 1999900,
      },
      items: [
        {
          sku: 'YNR-ANR-001-M',
          name: 'Royal Chanderi Silk Anarkali',
          color: 'Emerald Green',
          size: 'M',
          qty: 1,
          unitPrice: 1999900,
          lineTotal: 1999900,
          gstRate: 12,
          gstAmount: 214275,
          hsnCode: '6204',
        },
      ],
    };

    const { container } = render(<TaxInvoiceView order={codOrder} type="TAX" />);
    expect(screen.getByText(/Cash on Delivery \(COD\)/i)).toBeDefined();
    expect(screen.queryByText(/Gateway Ref:/i)).toBeNull();
    expect(container.querySelector('.print\\:grid-cols-12')).not.toBeNull();
    expect(container.querySelector('.print\\:flex-row')).not.toBeNull();
  });

  it('renders reseller online order as RETAIL INVOICE with Razorpay ref, customer final price, and no wholesale/margin leakage', () => {
    const resellerOrder = {
      orderNo: 'YNR-2611-00102',
      createdAt: '2026-11-27T11:00:00.000Z',
      shippingAddress: {
        name: 'Aarti Sharma',
        phone: '9876543210',
        line1: '14 Park Street',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700016',
      },
      payment: {
        method: 'ONLINE',
        status: 'PAID',
        razorpayPaymentId: 'pay_U5S88DTsTqerfJ',
        paidPaise: 2499900,
        duePaise: 0,
      },
      reselling: {
        isResellerOrder: true,
        senderName: 'Ananya Silk Atelier',
        baseAmount: 1999900,
        buyerAmount: 2499900,
        marginTotal: 500000,
      },
      pricing: {
        itemsTotal: 1999900,
        taxableAmount: 2232054,
        gstTotal: 267846,
        shippingFee: 0,
        grandTotal: 1999900,
        finalPrice: 2499900,
        paidAmount: 2499900,
        dueAmount: 0,
      },
      items: [
        {
          sku: 'YNR-ANR-001-M',
          name: 'Royal Chanderi Silk Anarkali',
          color: 'Emerald Green',
          size: 'M',
          qty: 1,
          baseSellingPrice: 1999900,
          sellingPrice: 1999900,
          resalePrice: 2499900,
          marginPerUnit: 500000,
          lineTotal: 1999900,
          gstPercent: 12,
          gstAmount: 267846,
          hsnCode: '6204',
        },
      ],
    };

    const { container } = render(<TaxInvoiceView order={resellerOrder} type="RESELLING" />);
    expect(screen.getByText(/RETAIL INVOICE/i)).toBeDefined();
    expect(screen.getByText(/ONLINE \(Razorpay\)/i)).toBeDefined();
    expect(screen.getByText(/Gateway Ref:/i)).toBeDefined();
    expect(screen.getByText('pay_U5S88DTsTqerfJ')).toBeDefined();
    expect(screen.getAllByText('INR 24,999.00').length).toBeGreaterThan(0);
    // Zero wholesale or reseller margin leakage on buyer-facing invoice
    expect(container.textContent).not.toContain('19,999');
    expect(container.textContent).not.toContain('5,000');
  });
});
