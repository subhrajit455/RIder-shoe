import { api } from './api';

export const returnService = {
  async listReturns(params = {}) {
    const res = await api.get('/admin/manual-returns', { params });
    return res;
  },

  async getReturn(id) {
    const res = await api.get(`/admin/manual-returns/${id}`);
    return res;
  },

  async createReturn(data) {
    const res = await api.post('/admin/manual-returns', data);
    return res;
  },
};

