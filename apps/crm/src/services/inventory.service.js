import { api } from './api';

export const inventoryService = {
  // Batch Management
  async listBatches(params = {}) {
    const res = await api.get('/admin/batches', { params });
    return res;
  },

  async getBatch(id) {
    const res = await api.get(`/admin/batches/${id}`);
    return res;
  },

  async createBatch(data) {
    const res = await api.post('/admin/batches', data);
    return res;
  },

  async receiveIntoBatch(id, data) {
    const res = await api.post(`/admin/batches/${id}/receive`, data);
    return res;
  },

  async updateBatchStatus(id, data) {
    const res = await api.patch(`/admin/batches/${id}/status`, data);
    return res;
  },

  async searchBatches(q) {
    const res = await api.get('/admin/batches/search', { params: { q } });
    return res;
  },

  async downloadReceiveTemplate() {
    const res = await api.get('/admin/batches/import/template', {
      responseType: 'blob',
    });
    return res;
  },

  async importStockReceipts(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/admin/batches/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res;
  },

  // Stock Adjustments & Ledger
  async adjustStock(data) {
    const res = await api.post('/admin/inventory/adjust', data);
    return res;
  },

  async listMovements(params = {}) {
    const res = await api.get('/admin/inventory/movements', { params });
    return res;
  },

  async listLowStock(params = {}) {
    const res = await api.get('/admin/inventory/low-stock', { params });
    return res;
  },

  async getBatchWiseReport(params = {}) {
    const res = await api.get('/admin/reports/batch-wise', { params });
    return res;
  },
};

export default inventoryService;

