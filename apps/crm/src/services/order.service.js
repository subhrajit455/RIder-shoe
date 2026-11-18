import { api } from './api';

export const orderService = {
  // Orders List & Details
  async listOrders(params = {}) {
    const res = await api.get('/admin/orders', { params });
    return res;
  },

  async getOrder(orderNo) {
    const res = await api.get(`/admin/orders/${orderNo}`);
    return res;
  },

  async updateOrderStatus(orderNo, data) {
    const res = await api.patch(`/admin/orders/${orderNo}/status`, data);
    return res;
  },

  async attachPackingProof(orderNo, data) {
    const res = await api.post(`/admin/orders/${orderNo}/packing-proof`, data);
    return res;
  },

  async createManualOrder(data) {
    const res = await api.post('/admin/orders/manual', data);
    return res;
  },

  async addOrderPayment(orderNo, data) {
    const res = await api.post(`/admin/orders/${orderNo}/payments`, data);
    return res;
  },

  async downloadInvoice(orderNo, type = 'INTERNAL') {
    const res = await api.get(`/admin/orders/${orderNo}/invoices/${type}`, {
      responseType: 'blob',
    });
    return res;
  },

  // Logistics overrides on order level
  async manualAwbOverride(orderNo, data) {
    const res = await api.post(`/admin/orders/${orderNo}/shipment/manual-awb`, data);
    return res;
  },

  async retryShipment(orderNo) {
    const res = await api.post(`/admin/orders/${orderNo}/shipment/retry`);
    return res;
  },

  async updateOrderShipping(orderNo, data) {
    const res = await api.patch(`/admin/orders/${orderNo}/shipping`, data);
    return res;
  },
};

export default orderService;

