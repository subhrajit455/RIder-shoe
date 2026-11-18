import { api } from './api';

export const marketingService = {
  // ---------------------------------------------------------------------------
  // Coupons Management
  // ---------------------------------------------------------------------------
  async listCoupons(params = {}) {
    const res = await api.get('/admin/coupons', { params });
    return res;
  },

  async getCoupon(id) {
    const res = await api.get(`/admin/coupons/${id}`);
    return res;
  },

  async createCoupon(data) {
    const res = await api.post('/admin/coupons', data);
    return res;
  },

  async updateCoupon(id, data) {
    const res = await api.patch(`/admin/coupons/${id}`, data);
    return res;
  },

  async deleteCoupon(id) {
    const res = await api.delete(`/admin/coupons/${id}`);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Promotional Banners
  // ---------------------------------------------------------------------------
  async listBanners(params = {}) {
    const res = await api.get('/admin/banners', { params });
    return res;
  },

  async getBanner(id) {
    const res = await api.get(`/admin/banners/${id}`);
    return res;
  },

  async createBanner(data) {
    const res = await api.post('/admin/banners', data);
    return res;
  },

  async updateBanner(id, data) {
    const res = await api.patch(`/admin/banners/${id}`, data);
    return res;
  },

  async deleteBanner(id) {
    const res = await api.delete(`/admin/banners/${id}`);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Dynamic Home Sections
  // ---------------------------------------------------------------------------
  async listHomeSections(params = {}) {
    const res = await api.get('/admin/home-sections', { params });
    return res;
  },

  async getHomeSection(id) {
    const res = await api.get(`/admin/home-sections/${id}`);
    return res;
  },

  async createHomeSection(data) {
    const res = await api.post('/admin/home-sections', data);
    return res;
  },

  async updateHomeSection(id, data) {
    const res = await api.patch(`/admin/home-sections/${id}`, data);
    return res;
  },

  async reorderHomeSections(orderArray) {
    const list = Array.isArray(orderArray)
      ? orderArray
      : orderArray?.orders || orderArray?.sections || [];
    const res = await api.post('/admin/home-sections/reorder', {
      orders: list,
      sections: list,
    });
    return res;
  },

  async deleteHomeSection(id) {
    const res = await api.delete(`/admin/home-sections/${id}`);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Static CMS Pages
  // ---------------------------------------------------------------------------
  async listPages(params = {}) {
    const res = await api.get('/admin/pages', { params });
    return res;
  },

  async getPage(id) {
    const res = await api.get(`/admin/pages/${id}`);
    return res;
  },

  async createPage(data) {
    const res = await api.post('/admin/pages', data);
    return res;
  },

  async updatePage(id, data) {
    const res = await api.patch(`/admin/pages/${id}`, data);
    return res;
  },

  async deletePage(id) {
    const res = await api.delete(`/admin/pages/${id}`);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Customer Concierge Enquiries
  // ---------------------------------------------------------------------------
  async listEnquiries(params = {}) {
    const res = await api.get('/admin/enquiries', { params });
    return res;
  },

  async getEnquiry(id) {
    const res = await api.get(`/admin/enquiries/${id}`);
    return res;
  },

  async replyToEnquiry(id, data) {
    const res = await api.post(`/admin/enquiries/${id}/reply`, data);
    return res;
  },

  async updateEnquiryStatus(id, data) {
    const res = await api.patch(`/admin/enquiries/${id}/status`, data);
    return res;
  },
};

