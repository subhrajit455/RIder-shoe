import { api } from './api';

export const storefrontService = {
  // ---------------------------------------------------------------------------
  // Mega Menu & Categories
  // ---------------------------------------------------------------------------
  async getStoreMenu() {
    const res = await api.get('/store/menu');
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // CMS, Banners & Homepage
  // ---------------------------------------------------------------------------
  async getHomePage() {
    const res = await api.get('/store/home');
    return res.data || res;
  },

  async getBanners() {
    const res = await api.get('/store/banners');
    return res.data || res;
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
    const res = await api.get('/store/settings');
    return res.data || res;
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
  // Reseller Public Share Links
  // ---------------------------------------------------------------------------
  async getPublicShare(token) {
    const res = await api.get(`/store/share/${token}`);
    return res.data || res;
  },

  // ---------------------------------------------------------------------------
  // Checkout, Payments & Orders (Phase F9)
  // ---------------------------------------------------------------------------
  async previewCheckout(payload) {
    const res = await api.post('/checkout/preview', payload);
    return res.data || res;
  },

  async placeOrder(payload) {
    const res = await api.post('/checkout/place', payload);
    return res.data || res;
  },

  async verifyPayment(payload) {
    const res = await api.post('/payments/razorpay/verify', payload);
    return res.data || res;
  },

  async getOrder(orderNo) {
    const res = await api.get(`/orders/${orderNo}`);
    return res.data || res;
  },

  async applyCoupon(code) {
    const res = await api.post('/cart/coupon/apply', { code });
    return res.data || res;
  },

  async getCustomerProfile() {
    const res = await api.get('/users/customer/me');
    return res.data || res;
  },
};

export default storefrontService;

