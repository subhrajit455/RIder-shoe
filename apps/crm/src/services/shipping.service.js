import { api } from './api';

export const shippingService = {
  // Shipments List & Details
  async listShipments(params = {}) {
    const res = await api.get('/admin/shipments', { params });
    return res;
  },

  async getShipment(id) {
    const res = await api.get(`/admin/shipments/${id}`);
    return res;
  },

  async downloadLabel(id) {
    const res = await api.get(`/admin/shipments/${id}/label`, {
      responseType: 'blob',
    });
    return res;
  },

  async downloadManifest(id) {
    const res = await api.get(`/admin/shipments/${id}/manifest`, {
      responseType: 'blob',
    });
    return res;
  },

  async schedulePickup(id, data = {}) {
    const res = await api.post(`/admin/shipments/${id}/pickup`, data);
    return res;
  },

  async cancelShipment(id, data = {}) {
    const res = await api.post(`/admin/shipments/${id}/cancel`, data);
    return res;
  },

  async forceSync(id) {
    const res = await api.post(`/admin/shipments/${id}/force-sync`);
    return res;
  },
};

export default shippingService;

