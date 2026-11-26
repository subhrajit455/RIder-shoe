import { api } from './api';

export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      return resolve(true);
    }
    if (typeof document === 'undefined') {
      return resolve(false);
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      if (existing.dataset.rzpFailed === 'true') {
        existing.remove();
      } else {
        const timer = setTimeout(() => resolve(Boolean(window.Razorpay)), 6000);
        existing.addEventListener('load', () => {
          clearTimeout(timer);
          resolve(Boolean(window.Razorpay));
        }, { once: true });
        existing.addEventListener('error', () => {
          clearTimeout(timer);
          existing.dataset.rzpFailed = 'true';
          resolve(false);
        }, { once: true });
        return;
      }
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    const timer = setTimeout(() => resolve(Boolean(window.Razorpay)), 8000);
    script.onload = () => {
      clearTimeout(timer);
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.dataset.rzpFailed = 'true';
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

// =============================================================================
// CMS & Hero Slider Client-Side Cache Layer
// =============================================================================
const CMS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL
const memoryCmsCache = new Map();
const inflightCmsRequests = new Map();

const getCachedCms = (key) => {
  const item = memoryCmsCache.get(key);
  if (item && Date.now() - item.timestamp < CMS_CACHE_TTL_MS) {
    return item.data;
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const stored = window.sessionStorage.getItem(`ynr_cache_${key}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Date.now() - parsed.timestamp < CMS_CACHE_TTL_MS) {
          memoryCmsCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {
      // Ignore storage read failures
    }
  }
  return null;
};

const setCachedCms = (key, data) => {
  const entry = { data, timestamp: Date.now() };
  memoryCmsCache.set(key, entry);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(`ynr_cache_${key}`, JSON.stringify(entry));
    } catch {
      // Ignore storage write failures (quota exceeded, private mode)
    }
  }
};

export const clearCmsCache = (key = null) => {
  if (key) {
    memoryCmsCache.delete(key);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(`ynr_cache_${key}`);
      } catch {
        // Ignore
      }
    }
  } else {
    memoryCmsCache.clear();
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem('ynr_cache_banners_all');
        window.sessionStorage.removeItem('ynr_cache_banners_HERO_MAIN');
        window.sessionStorage.removeItem('ynr_cache_home_page');
      } catch {
        // Ignore
      }
    }
  }
};

// Global synchronization: Listen for CRM updates (cross-tab, storage event, BroadcastChannel)
if (typeof window !== 'undefined') {
  try {
    window.addEventListener('storage', (e) => {
      if (e.key === 'ynr_banners_updated_at' || e.key === 'ynr_cms_updated_at') {
        clearCmsCache();
      }
    });
    window.addEventListener('ynr_banners_updated', () => {
      clearCmsCache();
    });
    if (typeof window.BroadcastChannel !== 'undefined') {
      const channel = new window.BroadcastChannel('younora_cms_channel');
      channel.onmessage = (event) => {
        if (event?.data?.type === 'BANNERS_UPDATED' || event?.data?.type === 'CMS_UPDATED') {
          clearCmsCache();
        }
      };
    }
  } catch {
    // Unsupported or blocked environment
  }
}

export const storefrontService = {
  // ---------------------------------------------------------------------------
  // Mega Menu & Categories
  // ---------------------------------------------------------------------------
  async getStoreMenu() {
    const res = await api.get('/store/menu');
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // CMS, Banners & Homepage (Optimized with In-Memory & Persistent Caching)
  // ---------------------------------------------------------------------------
  clearBannersCache() {
    clearCmsCache();
  },

  clearCmsCache() {
    clearCmsCache();
  },

  async getHomePage(options = {}) {
    const { forceRefresh = false } = typeof options === 'boolean' ? { forceRefresh: options } : options;
    const cacheKey = 'home_page';

    if (!forceRefresh) {
      const cached = getCachedCms(cacheKey);
      if (cached) {
        return cached;
      }
    }

    if (inflightCmsRequests.has(cacheKey)) {
      return inflightCmsRequests.get(cacheKey);
    }

    const fetchPromise = (async () => {
      try {
        const params = forceRefresh ? { _t: Date.now() } : {};
        const res = await api.get('/store/home', { params });
        const data = res.data || res;
        setCachedCms(cacheKey, data);
        return data;
      } catch (err) {
        const stale = memoryCmsCache.get(cacheKey)?.data;
        if (stale) return stale;
        throw err;
      } finally {
        inflightCmsRequests.delete(cacheKey);
      }
    })();

    inflightCmsRequests.set(cacheKey, fetchPromise);
    return fetchPromise;
  },

  async getBanners(options = {}) {
    const opts =
      typeof options === 'string'
        ? { position: options }
        : typeof options === 'boolean'
        ? { forceRefresh: options }
        : options;
    const { forceRefresh = false, position } = opts;
    const cacheKey = position ? `banners_${position}` : 'banners_all';

    if (!forceRefresh) {
      const cached = getCachedCms(cacheKey);
      if (cached) {
        return cached;
      }
    }

    if (inflightCmsRequests.has(cacheKey)) {
      return inflightCmsRequests.get(cacheKey);
    }

    const fetchPromise = (async () => {
      try {
        const params = {};
        if (position) params.position = position;
        if (forceRefresh) params._t = Date.now();

        const res = await api.get('/store/banners', { params });
        const data = res.data || res;
        setCachedCms(cacheKey, data);
        return data;
      } catch (err) {
        const stale = memoryCmsCache.get(cacheKey)?.data;
        if (stale) return stale;
        throw err;
      } finally {
        inflightCmsRequests.delete(cacheKey);
      }
    })();

    inflightCmsRequests.set(cacheKey, fetchPromise);
    return fetchPromise;
  },

  async getCmsPage(slug) {
    const res = await api.get(`/store/pages/${slug}`);
    return res.data || res;
  },

  async checkPincode(pin) {
    const res = await api.get(`/store/pincode/${pin}`);
    return res.data || res;
  },

  async submitEnquiry(data) {
    const res = await api.post('/store/enquiry', data);
    return res.data || res;
  },

  async getSettings() {
    try {
      const res = await api.get('/store/settings');
      return res.data || res;
    } catch {
      const res = await api.get('/store/settings/config');
      return res.data || res;
    }
  },

  // ---------------------------------------------------------------------------
  // Catalog, Search & Filtering
  // ---------------------------------------------------------------------------
  async listProducts(params = {}) {
    const res = await api.get('/store/products', { params });
    return res;
  },

  async getProductBySlug(slug) {
    const res = await api.get(`/store/products/${slug}`);
    return res.data || res;
  },

  async getSimilarProducts(slug) {
    const res = await api.get(`/store/products/${slug}/similar`);
    return res.data || res;
  },

  async getFilters(params = {}) {
    const res = await api.get('/store/filters', { params });
    return res.data || res;
  },

  async searchProducts(query, params = {}) {
    const res = await api.get('/store/search', { params: { q: query, ...params } });
    return res.data || res;
  },

  async suggestSearch(query) {
    const res = await api.get('/store/search/suggest', { params: { q: query } });
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Batch Lineage Lookup (§11 Batch System)
  // ---------------------------------------------------------------------------
  async lookupBatch(batchNo) {
    const res = await api.get(`/store/batch/${encodeURIComponent(batchNo)}`);
    return res.data || res;
  },

  async getSizeChart(id) {
    const res = await api.get(`/store/size-charts/${id}`);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Checkout, Payments & Coupons (Phase F9)
  // ---------------------------------------------------------------------------
  async previewCheckout(payload) {
    const res = await api.post('/checkout/preview', payload);
    return res.data || res;
  },

  async placeOrder(payload) {
    const res = await api.post('/checkout/place', payload);
    return res.data || res;
  },

  async initializeOrderPayment(orderNo) {
    const res = await api.post(`/payments/razorpay/initialize/${orderNo}`);
    return res.data || res;
  },

  async verifyPayment(payload) {
    const res = await api.post('/payments/razorpay/verify', payload);
    return res.data || res;
  },

  async applyCoupon(code) {
    const res = await api.post('/cart/coupon', { code });
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Customer Auth (Phase F10)
  // ---------------------------------------------------------------------------
  async customerLogin(credentials) {
    const res = await api.post('/auth/customer/login', credentials);
    return res.data || res;
  },

  async customerRegister(data) {
    const res = await api.post('/auth/customer/register', data);
    return res.data || res;
  },

  async customerLogout() {
    const res = await api.post('/auth/customer/logout');
    return res.data || res;
  },

  async customerForgotPassword(data) {
    const res = await api.post('/auth/customer/forgot-password', data);
    return res.data || res;
  },

  async customerResetPassword(data) {
    const res = await api.post('/auth/customer/reset-password', data);
    return res.data || res;
  },

  async customerVerifyEmail(data) {
    const res = await api.post('/auth/customer/verify-email', data);
    return res.data || res;
  },

  async customerResendVerification(data) {
    const res = await api.post('/auth/customer/resend-verification', data);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Customer Profile & Addresses (Phase F10)
  // ---------------------------------------------------------------------------
  async getCustomerProfile() {
    const res = await api.get('/me');
    return res.data || res;
  },

  async updateCustomerProfile(data) {
    const res = await api.patch('/me', data);
    return res.data || res;
  },

  async changeCustomerPassword(data) {
    const res = await api.post('/me/change-password', data);
    return res.data || res;
  },

  async listAddresses() {
    const res = await api.get('/addresses');
    return res.data || res;
  },

  async createAddress(data) {
    const res = await api.post('/addresses', data);
    return res.data || res;
  },

  async getAddress(id) {
    const res = await api.get(`/addresses/${id}`);
    return res.data || res;
  },

  async updateAddress(id, data) {
    const res = await api.patch(`/addresses/${id}`, data);
    return res.data || res;
  },

  async deleteAddress(id) {
    const res = await api.delete(`/addresses/${id}`);
    return res.data || res;
  },

  async setDefaultAddress(id) {
    const res = await api.patch(`/addresses/${id}/default`);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Customer Orders & Tracking (Phase F10)
  // ---------------------------------------------------------------------------
  async getCustomerOrders(params = {}) {
    const res = await api.get('/orders', { params });
    return res.data || res;
  },

  async getOrder(orderNo) {
    const res = await api.get(`/orders/${orderNo}`);
    return res.data || res;
  },

  async cancelOrder(orderNo, reason) {
    const res = await api.post(`/orders/${orderNo}/cancel`, { reason });
    return res.data || res;
  },

  async getOrderTrack(orderNo) {
    const res = await api.get(`/orders/${orderNo}/track`);
    return res.data || res;
  },

  async downloadInvoice(orderNo, type = 'TAX') {
    const res = await api.get(`/orders/${orderNo}/invoices/${type}`, {
      responseType: 'blob',
    });
    return res;
  },

  // ---------------------------------------------------------------------------
  // Customer Reviews (Phase F10)
  // ---------------------------------------------------------------------------
  async submitReview(data) {
    const res = await api.post('/reviews', data);
    return res.data || res;
  },

  async getCustomerReviews() {
    const res = await api.get('/reviews/me');
    return res.data || res;
  },

  async updateReview(id, data) {
    const res = await api.patch(`/reviews/${id}`, data);
    return res.data || res;
  },

  async deleteReview(id) {
    const res = await api.delete(`/reviews/${id}`);
    return res.data || res;
  },

  async getProductReviews(slug, params = {}) {
    const res = await api.get(`/reviews/product/${slug}`, { params });
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Wishlist (Phase F10)
  // ---------------------------------------------------------------------------
  async getWishlist(params = {}) {
    const res = await api.get('/wishlist', { params });
    return res.data || res;
  },

  async addToWishlist(productId) {
    const res = await api.post(`/wishlist/${productId}`);
    return res.data || res;
  },

  async removeFromWishlist(productId) {
    const res = await api.delete(`/wishlist/${productId}`);
    return res.data || res;
  },

  async checkInWishlist(productId) {
    const res = await api.get(`/wishlist/check/${productId}`);
    return res.data || res;
  },

  async mergeWishlist(payload = {}) {
    const body = typeof payload === 'string' ? { guestToken: payload } : payload;
    const res = await api.post('/wishlist/merge', body);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Notifications (Phase F10)
  // ---------------------------------------------------------------------------
  async getNotifications(params = {}) {
    const res = await api.get('/notifications', { params });
    return res.data || res;
  },

  async getUnreadNotificationsCount() {
    const res = await api.get('/notifications/unread-count');
    const raw = res?.data || res;
    return typeof raw === 'number'
      ? raw
      : raw?.unreadCount ?? raw?.count ?? res?.unreadCount ?? res?.count ?? 0;
  },

  async markAllNotificationsRead() {
    const res = await api.patch('/notifications/read-all');
    return res.data || res;
  },

  async markNotificationRead(id) {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data || res;
  },

  async deleteNotification(id) {
    const res = await api.delete(`/notifications/${id}`);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Reseller Panel & Wallet (Phase F10)
  // ---------------------------------------------------------------------------
  async getResellerSettings() {
    const res = await api.get('/reseller/settings');
    return res.data || res;
  },

  async getResellerProfile() {
    const res = await api.get('/reseller/me');
    return res.data || res;
  },

  async updateResellerProfile(data) {
    const res = await api.patch('/reseller/me', data);
    return res.data || res;
  },

  async activateReseller(data = {}) {
    const res = await api.post('/reseller/activate', data);
    return res.data || res;
  },

  async applyReseller(data) {
    const res = await api.post('/reseller/apply', data);
    return res.data || res;
  },

  async getResellerWallet(params = {}) {
    const res = await api.get('/reseller/wallet', { params });
    return res.data || res;
  },

  async requestResellerPayout(data) {
    const res = await api.post('/reseller/payouts', data);
    return res.data || res;
  },

  async getResellerPayouts(params = {}) {
    const res = await api.get('/reseller/payouts', { params });
    return res.data || res;
  },

  async getResellerOrders(params = {}) {
    const res = await api.get('/reseller/orders', { params });
    return res.data || res;
  },

  async createResellerShare(data) {
    const res = await api.post('/reseller/shares', data);
    return res.data || res;
  },

  async listResellerShares(params = {}) {
    const res = await api.get('/reseller/shares', { params });
    return res.data || res;
  },

  async getPublicShare(token) {
    const res = await api.get(`/store/share/${token}`);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Cart & Bag Management
  // ---------------------------------------------------------------------------
  async getCart(params = {}) {
    const res = await api.get('/cart', { params });
    return res.data || res;
  },

  async addToCart({ variantId, qty = 1, shareToken = null }) {
    const res = await api.post('/cart/items', { variantId, qty, shareToken });
    return res.data || res;
  },

  async updateCartQty(variantId, qty) {
    const res = await api.patch(`/cart/items/${variantId}`, { qty });
    return res.data || res;
  },

  async removeFromCart(variantId) {
    const res = await api.delete(`/cart/items/${variantId}`);
    return res.data || res;
  },

  async clearCart() {
    const res = await api.delete('/cart');
    return res.data || res;
  },

  async applyCartCoupon(code) {
    const res = await api.post('/cart/coupon', { code });
    return res.data || res;
  },

  async removeCartCoupon() {
    const res = await api.delete('/cart/coupon');
    return res.data || res;
  },

  async mergeCart(payload = {}) {
    const body = typeof payload === 'string' ? { guestToken: payload } : payload;
    const res = await api.post('/cart/merge', body);
    return res.data || res;
  },
};

export default storefrontService;
