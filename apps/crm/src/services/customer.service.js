import { api } from './api';

export const customerService = {
  async listCustomers(params = {}) {
    const res = await api.get('/admin/customers', { params });
    return res;
  },

  async createCustomer(data) {
    const res = await api.post('/admin/customers', data);
    return res;
  },

  async getCustomer(id) {
    const res = await api.get(`/admin/customers/${id}`);
    return res;
  },

  async updateBlockStatus(id, data) {
    const res = await api.patch(`/admin/customers/${id}/block`, data);
    return res;
  },

  async updateCodRestriction(id, data) {
    const res = await api.patch(`/admin/customers/${id}/cod-restriction`, data);
    return res;
  },

  async addAdminNote(id, data) {
    const res = await api.post(`/admin/customers/${id}/notes`, data);
    return res;
  },
};

