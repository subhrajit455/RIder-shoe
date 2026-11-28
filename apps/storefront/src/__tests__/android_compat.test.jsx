import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from '@younora/shared-ui';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { CartProvider } from '../context/CartContext';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import { isAndroidApp, initAndroidAppEnvironment, getPublicShareUrl } from '../utils/androidApp';

describe('Android App Compatibility & Safe Area', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('android-app');
    window.sessionStorage.clear();
    delete window.Android;
    delete window.AndroidInterface;
    delete window.isNativeApp;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(navigator, 'userAgent', {
      writable: true,
      configurable: true,
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
    });
  });

  it('does NOT detect normal mobile browser (innerWidth 375) as Android App', () => {
    expect(isAndroidApp()).toBe(false);
    expect(initAndroidAppEnvironment()).toBe(false);
    expect(document.documentElement.classList.contains('android-app')).toBe(false);
  });

  it('detects Android WebView / wrapper globals and applies android-app class + #001244 theme-color + no-zoom viewport', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#ffffff';
    document.head.appendChild(meta);

    const viewportMeta = document.createElement('meta');
    viewportMeta.name = 'viewport';
    viewportMeta.content = 'width=device-width, initial-scale=1.0, viewport-fit=cover';
    document.head.appendChild(viewportMeta);

    window.Android = {};
    expect(isAndroidApp()).toBe(true);
    expect(initAndroidAppEnvironment()).toBe(true);
    expect(document.documentElement.classList.contains('android-app')).toBe(true);
    expect(meta.getAttribute('content')).toBe('#001244');
    expect(viewportMeta.getAttribute('content')).toContain('user-scalable=no');

    meta.remove();
    viewportMeta.remove();
  });

  it('renders StorefrontLayout with ynr-site-footer and nested Android back button with direct-link fallback', () => {
    const { container } = render(
      <ToastProvider>
        <CustomerAuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/products/royal-silk-saree']}>
              <Routes>
                <Route element={<StorefrontLayout />}>
                  <Route path="/products" element={<div>Products Catalog Fallback</div>} />
                  <Route path="/products/:slug" element={<div>Product Details Page</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </CustomerAuthProvider>
      </ToastProvider>
    );

    expect(container.querySelector('footer.ynr-site-footer')).not.toBeNull();
    const backWrapper = container.querySelector('.android-app-back-button');
    expect(backWrapper).not.toBeNull();

    // Direct link with no in-app history falls back to /products
    fireEvent.click(screen.getByRole('button', { name: /go back/i }));
    expect(screen.getByText('Products Catalog Fallback')).toBeDefined();
  });

  it('builds a valid public HTTPS share URL without localhost or ?app=true flags', () => {
    window.history.pushState({}, '', '/products/royal-silk-saree?app=true&ref=RSL-101');
    const url = getPublicShareUrl();
    expect(url).toBe('https://younora.com/products/royal-silk-saree?ref=RSL-101');
  });

  it('renders Shop in MobileBottomNav right after Home', () => {
    const { container } = render(
      <ToastProvider>
        <CustomerAuthProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route element={<StorefrontLayout />}>
                  <Route path="/" element={<div>Home</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </CustomerAuthProvider>
      </ToastProvider>
    );

    const nav = container.querySelector('nav[aria-label="Mobile bottom navigation"]');
    expect(nav).not.toBeNull();
    const labels = Array.from(nav.querySelectorAll('a')).map((a) => a.textContent.trim());
    expect(labels).toEqual(['Home', 'Shop', 'Wishlist', 'Bag', 'Account']);
    const shopLink = nav.querySelector('a[href="/products"]');
    expect(shopLink).not.toBeNull();
  });
});
