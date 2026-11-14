import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@younora/shared-ui';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { CartProvider } from '../context/CartContext';
import { Seo } from '../components/common/Seo';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import { StaticCmsPage } from '../pages/StaticCmsPage';
import { analytics } from '../services/analytics.service';
import { storefrontService } from '../services/storefront.service';

// Mock storefrontService
vi.mock('../services/storefront.service', () => ({
  storefrontService: {
    getCmsPage: vi.fn(),
    getStoreMenu: vi.fn().mockResolvedValue([]),
    getUnreadNotificationsCount: vi.fn().mockResolvedValue({ count: 0 }),
  },
}));

function ProblemChild() {
  throw new Error('Simulation of catastrophic render error');
}

describe('Phase F11: QA, Performance, Accessibility, SEO & Launch Readiness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // 1. SEO & Structured Data (JSON-LD)
  // ---------------------------------------------------------------------------
  describe('SEO & Structured Data Engine', () => {
    it('injects document title, meta tags, and Organization/Product JSON-LD schemas', () => {
      render(
        <Seo
          title="Royal Chanderi Silk Anarkali"
          description="Bespoke handcrafted silk silhouette with pure metallic Zari embroidery."
          image="https://younora.com/images/anarkali-green.jpg"
          canonicalUrl="/products/royal-chanderi-silk-anarkali"
          productSchema={{
            name: 'Royal Chanderi Silk Anarkali',
            image: 'https://younora.com/images/anarkali-green.jpg',
            price: 999900, // 9,999 Rupees in paise
            inStock: true,
            sku: 'YNR-ANR-001',
            brand: 'Younora Atelier',
          }}
          breadcrumbs={[
            { name: 'Home', path: '/' },
            { name: 'Anarkali', path: '/products/royal-chanderi-silk-anarkali' },
          ]}
        />
      );

      // Verify Title
      expect(document.title).toContain('Royal Chanderi Silk Anarkali | Younora Atelier');

      // Verify Meta Description
      const descMeta = document.querySelector('meta[name="description"]');
      expect(descMeta?.getAttribute('content')).toContain('Bespoke handcrafted silk silhouette');

      // Verify OpenGraph
      const ogTitle = document.querySelector('meta[property="og:title"]');
      expect(ogTitle?.getAttribute('content')).toContain('Royal Chanderi Silk Anarkali');

      // Verify Canonical Link
      const canonical = document.querySelector('link[rel="canonical"]');
      expect(canonical?.getAttribute('href')).toBe('https://younora.com/products/royal-chanderi-silk-anarkali');

      // Verify JSON-LD Structured Data Script
      const jsonLdScript = document.getElementById('younora-structured-data');
      expect(jsonLdScript).toBeDefined();
      const parsedData = JSON.parse(jsonLdScript?.textContent || '[]');

      // Schema 1: Organization
      const orgSchema = parsedData.find((s) => s['@type'] === 'Organization');
      expect(orgSchema).toBeDefined();
      expect(orgSchema.name).toBe('Younora Luxury Atelier');

      // Schema 2: Product
      const prodSchema = parsedData.find((s) => s['@type'] === 'Product');
      expect(prodSchema).toBeDefined();
      expect(prodSchema.name).toBe('Royal Chanderi Silk Anarkali');
      expect(prodSchema.offers.price).toBe('9999.00'); // Converted from paise
      expect(prodSchema.offers.priceCurrency).toBe('INR');

      // Schema 3: BreadcrumbList
      const breadcrumbSchema = parsedData.find((s) => s['@type'] === 'BreadcrumbList');
      expect(breadcrumbSchema).toBeDefined();
      expect(breadcrumbSchema.itemListElement.length).toBe(2);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Application Error Boundary
  // ---------------------------------------------------------------------------
  describe('Atelier Error Boundary', () => {
    it('catches runtime component crash and renders luxury recovery screen', () => {
      // Suppress console.error in test
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

      render(
        <ErrorBoundary>
          <ProblemChild />
        </ErrorBoundary>
      );

      expect(screen.getByText('Service Interruption')).toBeDefined();
      expect(screen.getByText('Reload Page')).toBeDefined();
      expect(screen.getByText('Return to Home')).toBeDefined();

      spy.mockRestore();
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Web Accessibility (WCAG AA) & Landmarks
  // ---------------------------------------------------------------------------
  describe('Accessibility & WCAG AA Landmarks', () => {
    it('provides accessible skip-to-content link and main landmark with tabindex', () => {
      render(
        <ToastProvider>
          <CustomerAuthProvider>
            <CartProvider>
              <MemoryRouter>
                <StorefrontLayout />
              </MemoryRouter>
            </CartProvider>
          </CustomerAuthProvider>
        </ToastProvider>
      );

      const skipLink = screen.getByText('Skip to main content');
      expect(skipLink).toBeDefined();
      expect(skipLink.getAttribute('href')).toBe('#main-content');

      const mainLandmark = document.getElementById('main-content');
      expect(mainLandmark).toBeDefined();
      expect(mainLandmark?.getAttribute('tabindex')).toBe('-1');
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Analytics Service Dispatcher
  // ---------------------------------------------------------------------------
  describe('Analytics & E-Commerce Event Dispatcher', () => {
    it('dispatches analytics events safely to gtag and fbq when available', () => {
      window.gtag = vi.fn();
      window.fbq = vi.fn();

      analytics.pageView('/products', 'Couture Catalog');
      expect(window.gtag).toHaveBeenCalledWith('event', 'page_view', expect.any(Object));
      expect(window.fbq).toHaveBeenCalledWith('track', 'PageView');

      analytics.viewItem({
        _id: 'prod-1',
        name: 'Banarasi Saree',
        brand: 'Younora',
        price: 1500000,
      });
      expect(window.gtag).toHaveBeenCalledWith('event', 'view_item', expect.objectContaining({ value: 15000 }));
      expect(window.fbq).toHaveBeenCalledWith('track', 'ViewContent', expect.objectContaining({ value: 15000 }));

      analytics.addToCart({
        productId: 'prod-1',
        name: 'Banarasi Saree',
        pricePaise: 1500000,
        qty: 1,
      });
      expect(window.gtag).toHaveBeenCalledWith('event', 'add_to_cart', expect.any(Object));
      expect(window.fbq).toHaveBeenCalledWith('track', 'AddToCart', expect.any(Object));

      analytics.purchase({
        orderNo: 'YNR-2611-00001',
        grandTotal: 1500000,
        items: [{ title: 'Banarasi Saree', quantity: 1 }],
      });
      expect(window.gtag).toHaveBeenCalledWith('event', 'purchase', expect.objectContaining({ transaction_id: 'YNR-2611-00001' }));
      expect(window.fbq).toHaveBeenCalledWith('track', 'Purchase', expect.any(Object));

      analytics.resellerShare('banarasi-saree', 'whatsapp');
      expect(window.gtag).toHaveBeenCalledWith('event', 'share', expect.objectContaining({ method: 'whatsapp' }));
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Statutory Legal & Editorial CMS Pages
  // ---------------------------------------------------------------------------
  describe('Legal & Compliance CMS Pages', () => {
    it('renders Terms of Sale with statutory Indian consumer law and jurisdiction', async () => {
      storefrontService.getCmsPage.mockRejectedValueOnce(new Error('Use fallback'));

      render(
        <MemoryRouter initialEntries={['/pages/terms']}>
          <Routes>
            <Route path="/pages/:slug" element={<StaticCmsPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Terms of Haute Couture Sale & Service')).toBeDefined();
        expect(screen.getByText(/Pricing & Paise Integrity/i)).toBeDefined();
        expect(screen.getByText(/Courts of New Delhi/i)).toBeDefined();
      });
    });

    it('renders Privacy Governance policy with IT Act 2000 and encryption terms', async () => {
      storefrontService.getCmsPage.mockRejectedValueOnce(new Error('Use fallback'));

      render(
        <MemoryRouter initialEntries={['/pages/privacy-policy']}>
          <Routes>
            <Route path="/pages/:slug" element={<StaticCmsPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Privacy Governance & Data Protection Policy')).toBeDefined();
        expect(screen.getAllByText(/Information Technology Act 2000/i).length).toBeGreaterThan(0);
        expect(screen.getByText(/PCI-DSS Level 1/i)).toBeDefined();
      });
    });

    it('renders Fabric Care & Muslin Storage guide for handloom silk preservation', async () => {
      storefrontService.getCmsPage.mockRejectedValueOnce(new Error('Use fallback'));

      render(
        <MemoryRouter initialEntries={['/pages/care-guide']}>
          <Routes>
            <Route path="/pages/:slug" element={<StaticCmsPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Artisanal Fabric Care & Muslin Storage')).toBeDefined();
        expect(screen.getByText(/Muslin Preservation Bags/i)).toBeDefined();
        expect(screen.getByText(/Dry Clean Only/i)).toBeDefined();
      });
    });
  });
});

