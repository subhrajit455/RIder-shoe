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

  // Pincode Shipping Prices
  async listShippingPrices(params = {}) {
    const res = await api.get('/admin/shipping-prices', { params });
    return res;
  },

  async createShippingPrice(data) {
    const res = await api.post('/admin/shipping-prices', data);
    return res;
  },

  async updateShippingPrice(id, data) {
    const res = await api.put(`/admin/shipping-prices/${id}`, data);
    return res;
  },

  async deleteShippingPrice(id) {
    const res = await api.delete(`/admin/shipping-prices/${id}`);
    return res;
  },
};

export default shippingService;

