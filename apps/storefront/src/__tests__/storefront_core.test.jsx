import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@younora/shared-ui';
import { CartProvider, useCart } from '../context/CartContext';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MiniCartDrawer } from '../components/layout/MiniCartDrawer';
import { ProductCard } from '../components/catalog/ProductCard';
import { SizeChartModal } from '../components/catalog/SizeChartModal';
import { BatchLookupModal } from '../components/batch/BatchLookupModal';
import { HomePage } from '../pages/HomePage';
import { ProductListingPage } from '../pages/ProductListingPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { BatchLookupPage } from '../pages/BatchLookupPage';
import { StaticCmsPage } from '../pages/StaticCmsPage';
import { storefrontService } from '../services/storefront.service';

// Mock storefrontService
vi.mock('../services/storefront.service', () => ({
  storefrontService: {
    getStoreMenu: vi.fn(),
    getHomePage: vi.fn(),
    getBanners: vi.fn(),
    getCmsPage: vi.fn(),
    checkPincode: vi.fn(),
    listProducts: vi.fn(),
    getProductBySlug: vi.fn(),
    getSimilarProducts: vi.fn(),
    getFilters: vi.fn(),
    suggestSearch: vi.fn(),
    lookupBatch: vi.fn(),
    getSettings: vi.fn().mockResolvedValue({ data: { store: { returnPhone: '+91 98765 43210' } } }),
    getProductReviews: vi.fn().mockResolvedValue({ data: { reviews: [], meta: {} } }),
  },
}));

const mockProduct = {
  _id: 'prod-001',
  id: 'prod-001',
  title: 'Royal Chanderi Silk Anarkali',
  slug: 'royal-chanderi-silk-anarkali',
  category: { name: 'Anarkali' },
  sku: 'YNR-ANR-001',
  isHandloom: true,
  stock: 5,
  colors: [
    { name: 'Emerald Green', hex: '#0B6623' },
    { name: 'Ruby Wine', hex: '#722F37' },
  ],
  pricing: {
    sellingPrice: 1999900, // ₹19,999 in paise
    mrp: 2499900, // ₹24,999 in paise
  },
  media: {
    images: ['/anarkali-1.jpg', '/anarkali-2.jpg'],
  },
  variants: [
    {
      _id: 'var-01',
      sku: 'YNR-ANR-001-M',
      color: { name: 'Emerald Green', hex: '#0B6623' },
      size: 'M',
      stockQuantity: 5,
      pricing: { sellingPrice: 1999900, mrp: 2499900 },
    },
  ],
};

function renderWithProviders(ui) {
  return render(
    <ToastProvider>
      <BrowserRouter>
        <CartProvider>{ui}</CartProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}

describe('Phase F8: Storefront Core Architecture & Browsing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.scrollTo = vi.fn();

    storefrontService.getStoreMenu.mockResolvedValue([
      {
        _id: 'aud-women',
        name: 'Women',
        categories: [{ _id: 'cat-lehenga', name: 'Lehengas', slug: 'lehengas' }],
      },
    ]);

    storefrontService.getBanners.mockResolvedValue([]);
    storefrontService.getHomePage.mockResolvedValue({
      sections: [
        {
          _id: 'sec-bridal',
          title: 'Royal Bridal Trousseau',
          products: [mockProduct],
        },
      ],
    });

    storefrontService.getFilters.mockResolvedValue({
      categories: [{ name: 'Anarkali', slug: 'anarkali' }],
      colors: [{ name: 'Emerald Green', hex: '#0B6623' }],
      sizes: ['XS', 'S', 'M', 'L'],
    });

    storefrontService.listProducts.mockResolvedValue({
      products: [mockProduct],
      total: 1,
      page: 1,
      totalPages: 1,
    });

    storefrontService.getProductBySlug.mockResolvedValue(mockProduct);
    storefrontService.getSimilarProducts.mockResolvedValue([mockProduct]);
  });

  // ---------------------------------------------------------------------------
  // 1. Navigation Shell & Brand Footer
  // ---------------------------------------------------------------------------
  it('renders luxury header with brand logo, search trigger, and cart controls', () => {
    renderWithProviders(<Header />);

    // Brand logo
    expect(screen.getByText('YOUNORA')).toBeDefined();
    expect(screen.getByText('Haute Couture')).toBeDefined();

    // Announcement top bar
    expect(screen.getByText(/complimentary insured pan-india dispatch/i)).toBeDefined();

    // Search bar input
    expect(screen.getByPlaceholderText(/search silhouettes, silks, zari/i)).toBeDefined();
  });

  it('displays active red bottom-border indicator for New Arrivals, Shop, and Best Sellers consistently', () => {
    // 1. Visit /products?sort=newest -> New Arrivals must be active
    const { unmount: unmountNewest } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/products?sort=newest']}>
          <CartProvider>
            <Header />
          </CartProvider>
        </MemoryRouter>
      </ToastProvider>
    );

    const newArrivalsLink = screen.getByRole('link', { name: 'New Arrivals' });
    expect(newArrivalsLink.className).toContain('after:bg-[#E84E1B]');
    const shopLink = screen.getByRole('link', { name: 'Shop' });
    expect(shopLink.className).not.toContain('after:bg-[#E84E1B]');
    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink.className).not.toContain('after:bg-[#E84E1B]');
    unmountNewest();

    // 2. Visit /products?sort=bestsellers -> Best Sellers must be active
    const { unmount: unmountBest } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/products?sort=bestsellers']}>
          <CartProvider>
            <Header />
          </CartProvider>
        </MemoryRouter>
      </ToastProvider>
    );

    const bestSellersLink = screen.getByRole('link', { name: 'Best Sellers' });
    expect(bestSellersLink.className).toContain('after:bg-[#E84E1B]');
    expect(screen.getByRole('link', { name: 'Shop' }).className).not.toContain('after:bg-[#E84E1B]');
    unmountBest();

    // 3. Visit /products -> Shop must be active
    const { unmount: unmountShop } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/products']}>
          <CartProvider>
            <Header />
          </CartProvider>
        </MemoryRouter>
      </ToastProvider>
    );

    expect(screen.getByRole('link', { name: 'Shop' }).className).toContain('after:bg-[#E84E1B]');
    expect(screen.getByRole('link', { name: 'New Arrivals' }).className).not.toContain('after:bg-[#E84E1B]');
    expect(screen.getByRole('link', { name: 'Best Sellers' }).className).not.toContain('after:bg-[#E84E1B]');
    unmountShop();
  });

  it('renders footer with 4 brand pillars and statutory GSTIN notice', () => {
    renderWithProviders(<Footer />);

    expect(screen.getByText('100% Certified Silks')).toBeDefined();
    expect(screen.getByText('FIFO Batch Lineage')).toBeDefined();
    expect(screen.getByText('Insured Dispatch')).toBeDefined();
    expect(screen.getByText(/gstin: 07aaaaa0000a1z5/i)).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 2. Product Card & Rule 7 Paise Pricing
  // ---------------------------------------------------------------------------
  it('renders ProductCard with formatted rupee pricing (Rule 7 paise) and discount badge', () => {
    renderWithProviders(<ProductCard product={mockProduct} />);

    expect(screen.getByText('Royal Chanderi Silk Anarkali')).toBeDefined();
    expect(screen.getByText('Pure Handloom')).toBeDefined();
    // 20% discount badge
    expect(screen.getByText('20% OFF')).toBeDefined();
    // Rupee amount from formatPaise
    expect(screen.getByText('₹19,999')).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 3. Cart Context & Slide-Over Drawer
  // ---------------------------------------------------------------------------
  it('manages cart state, subtotal in paise, and free shipping progress', () => {
    localStorage.setItem(
      'ynr_cust_profile',
      JSON.stringify({ id: 'cust-01', name: 'Aanya Sharma' })
    );

    function TestCartConsumer() {
      const { items, addToCart, subtotal, totalCount, openCart } = useCart();
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              addToCart(mockProduct, mockProduct.variants[0], 1);
              openCart();
            }}
          >
            Add Item
          </button>
          <span data-testid="cart-count">{totalCount}</span>
          <span data-testid="cart-subtotal">{subtotal}</span>
          <span data-testid="cart-length">{items.length}</span>
          <MiniCartDrawer />
        </div>
      );
    }

    renderWithProviders(<TestCartConsumer />);

    expect(screen.getByTestId('cart-count').textContent).toBe('0');
    expect(screen.getByTestId('cart-subtotal').textContent).toBe('0');

    // Click Add to Cart
    fireEvent.click(screen.getByRole('button', { name: /add item/i }));

    expect(screen.getByTestId('cart-count').textContent).toBe('1');
    expect(screen.getByTestId('cart-subtotal').textContent).toBe('1999900');

    // MiniCartDrawer should be visible
    expect(screen.getByText(/your atelier bag \(1\)/i)).toBeDefined();
    expect(screen.getByText(/you unlocked complimentary insured dispatch/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /proceed to checkout/i })).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 4. Product Listing Page (PLP)
  // ---------------------------------------------------------------------------
  it('loads and renders product listing grid with refinement filters', async () => {
    renderWithProviders(<ProductListingPage />);

    await waitFor(() => {
      expect(storefrontService.listProducts).toHaveBeenCalled();
    });

    expect(screen.getByText(/showing/i)).toBeDefined();
    expect(screen.getByText('Refine Trousseau')).toBeDefined();
    expect(screen.getByText('In-Stock Only')).toBeDefined();
    expect(screen.getByText('Garment Size')).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 5. Product Detail Page (PDP)
  // ---------------------------------------------------------------------------
  it('loads product detail page with size matrix, pincode check, and share buttons', async () => {
    storefrontService.checkPincode.mockResolvedValue({
      serviceable: true,
      codAvailable: true,
      estimatedDays: 3,
    });

    renderWithProviders(<ProductDetailPage />);

    await waitFor(() => {
      expect(storefrontService.getProductBySlug).toHaveBeenCalled();
    });

    expect(screen.getAllByText('Royal Chanderi Silk Anarkali').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Size Guide')).toBeDefined();
    expect(screen.getByText('Add to Shopping Bag')).toBeDefined();
    expect(screen.getByRole('button', { name: /share product/i })).toBeDefined();

    // Check Pincode form
    const pinInput = screen.getByPlaceholderText(/enter 6-digit pin code/i);
    fireEvent.change(pinInput, { target: { value: '110001' } });
    fireEvent.click(screen.getByRole('button', { name: /check/i }));

    await waitFor(() => {
      expect(storefrontService.checkPincode).toHaveBeenCalledWith('110001');
    });

    // Clicking "Add to Shopping Bag" without selecting a size opens SizeSelectionModal
    fireEvent.click(screen.getByText('Add to Shopping Bag'));
    await waitFor(() => {
      expect(screen.getAllByText('Select Size').length).toBeGreaterThanOrEqual(1);
    });

    // Selecting a size pill inside modal and confirming
    const sizeButtons = screen.getAllByRole('button', { name: /^m$/i });
    fireEvent.click(sizeButtons[sizeButtons.length - 1]);
    fireEvent.click(screen.getByRole('button', { name: /confirm & add to bag/i }));
  });

  // ---------------------------------------------------------------------------
  // 6. Batch Provenance Verification System
  // ---------------------------------------------------------------------------
  it('authenticates batch number on BatchLookupPage', async () => {
    storefrontService.lookupBatch.mockResolvedValue({
      batchNo: 'YNR-2611-WMN-0001',
      productName: 'Royal Chanderi Silk Anarkali',
      color: 'Emerald Green',
      loomOrigin: 'Varanasi Master Handloom',
      createdAt: '2026-11-01',
    });

    renderWithProviders(<BatchLookupPage />);

    expect(screen.getByText('Verify Garment Authenticity')).toBeDefined();

    const batchInput = screen.getByPlaceholderText(/ynr-2611-wmn-0001 or scan qr/i);
    fireEvent.change(batchInput, { target: { value: 'YNR-2611-WMN-0001' } });
    fireEvent.click(screen.getByRole('button', { name: /authenticate/i }));

    await waitFor(() => {
      expect(storefrontService.lookupBatch).toHaveBeenCalledWith('YNR-2611-WMN-0001');
    });

    expect(screen.getByText('Certified Genuine Younora Haute Couture')).toBeDefined();
    expect(screen.getByText('Varanasi Master Handloom')).toBeDefined();
  });

  it('renders BatchLookupModal correctly', () => {
    function ModalWrapper() {
      const { isBatchModalOpen, openBatchModal } = useCart();
      return (
        <div>
          <button type="button" onClick={openBatchModal}>
            Open Modal
          </button>
          <span data-testid="is-open">{String(isBatchModalOpen)}</span>
          <BatchLookupModal />
        </div>
      );
    }

    renderWithProviders(<ModalWrapper />);

    expect(screen.getByTestId('is-open').textContent).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /open modal/i }));
    expect(screen.getByTestId('is-open').textContent).toBe('true');
    expect(screen.getByText('Atelier Batch Lineage & Authenticity')).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 7. Size Chart Modal
  // ---------------------------------------------------------------------------
  it('toggles inch/cm measurement units in SizeChartModal', () => {
    renderWithProviders(<SizeChartModal isOpen={true} onClose={() => {}} />);

    expect(screen.getByText('Atelier Size & Measurement Guide')).toBeDefined();
    expect(screen.getByRole('button', { name: /^inches$/i })).toBeDefined();

    // Toggle to centimeters
    fireEvent.click(screen.getByRole('button', { name: /^cm$/i }));
    expect(screen.getByText(/standard silhouette sizing for anarkali/i)).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // 8. Static Editorial CMS Page
  // ---------------------------------------------------------------------------
  it('renders static editorial content on StaticCmsPage', async () => {
    storefrontService.getCmsPage.mockResolvedValue({
      title: 'Atelier Heritage & Craftsmanship',
      subtitle: 'Handloom preservation and lineage.',
      content: '<p>Centuries of pure Mulberry and Chanderi weaving excellence.</p>',
    });

    renderWithProviders(<StaticCmsPage />);

    await waitFor(() => {
      expect(screen.getByText(/atelier client care & heritage/i)).toBeDefined();
    });
  });
});
