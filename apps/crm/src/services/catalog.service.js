import { api } from './api';

export const catalogService = {
  // Audiences
  async listAudiences(params = {}) {
    const res = await api.get('/admin/audiences', { params });
    return res;
  },

  async getAudience(id) {
    const res = await api.get(`/admin/audiences/${id}`);
    return res;
  },

  async createAudience(data) {
    const res = await api.post('/admin/audiences', data);
    return res;
  },

  async updateAudience(id, data) {
    const res = await api.patch(`/admin/audiences/${id}`, data);
    return res;
  },

  async deleteAudience(id) {
    const res = await api.delete(`/admin/audiences/${id}`);
    return res;
  },

  // Categories
  async listCategories(params = {}) {
    const res = await api.get('/admin/categories', { params });
    return res;
  },

  async getCategory(id) {
    const res = await api.get(`/admin/categories/${id}`);
    return res;
  },

  async createCategory(data) {
    const res = await api.post('/admin/categories', data);
    return res;
  },

  async updateCategory(id, data) {
    const res = await api.patch(`/admin/categories/${id}`, data);
    return res;
  },

  async deleteCategory(id) {
    const res = await api.delete(`/admin/categories/${id}`);
    return res;
  },

  // Subcategories
  async listSubcategories(params = {}) {
    const res = await api.get('/admin/subcategories', { params });
    return res;
  },

  async getSubcategory(id) {
    const res = await api.get(`/admin/subcategories/${id}`);
    return res;
  },

  async createSubcategory(data) {
    const res = await api.post('/admin/subcategories', data);
    return res;
  },

  async updateSubcategory(id, data) {
    const res = await api.patch(`/admin/subcategories/${id}`, data);
    return res;
  },

  async deleteSubcategory(id) {
    const res = await api.delete(`/admin/subcategories/${id}`);
    return res;
  },

  // Attributes
  async listAttributes(params = {}) {
    const res = await api.get('/admin/attributes', { params });
    return res;
  },

  async createAttribute(data) {
    const res = await api.post('/admin/attributes', data);
    return res;
  },

  async updateAttribute(id, data) {
    const res = await api.patch(`/admin/attributes/${id}`, data);
    return res;
  },

  async deleteAttribute(id) {
    const res = await api.delete(`/admin/attributes/${id}`);
    return res;
  },

  // Size Charts
  async listSizeCharts(params = {}) {
    const res = await api.get('/admin/size-charts', { params });
    return res;
  },

  async createSizeChart(data) {
    const res = await api.post('/admin/size-charts', data);
    return res;
  },

  async updateSizeChart(id, data) {
    const res = await api.patch(`/admin/size-charts/${id}`, data);
    return res;
  },

  async deleteSizeChart(id) {
    const res = await api.delete(`/admin/size-charts/${id}`);
    return res;
  },

  // Image Upload
  async uploadImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/admin/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res;
  },
};
