import { api } from './api';

export const productService = {
  async listProducts(params = {}) {
    const res = await api.get('/admin/products', { params });
    return res;
  },

  async getProduct(id) {
    const res = await api.get(`/admin/products/${id}`);
    return res;
  },

  async createProduct(data) {
    const res = await api.post('/admin/products', data);
    return res;
  },

  async updateProduct(id, data) {
    const res = await api.patch(`/admin/products/${id}`, data);
    return res;
  },

  async updateProductStatus(id, status) {
    const res = await api.patch(`/admin/products/${id}/status`, { status });
    return res;
  },

  async toggleReselling(id, data) {
    const res = await api.patch(`/admin/products/${id}/resell`, data);
    return res;
  },

  async duplicateProduct(id) {
    const res = await api.post(`/admin/products/${id}/duplicate`);
    return res;
  },

  async deleteProduct(id) {
    const res = await api.delete(`/admin/products/${id}`);
    return res;
  },

  async exportCatalog(params = {}) {
    const res = await api.get('/admin/products/export', {
      params,
      responseType: 'blob',
    });
    return res;
  },

  async downloadTemplate() {
    const res = await api.get('/admin/products/import/template', {
      responseType: 'blob',
    });
    return res;
  },

  async bulkImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/admin/products/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res;
  },
};
