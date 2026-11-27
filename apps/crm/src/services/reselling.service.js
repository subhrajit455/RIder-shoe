import { api } from './api';

export const resellingService = {
  // ---------------------------------------------------------------------------
  // Reseller Directory & Lifecycle
  // ---------------------------------------------------------------------------
  async listResellers(params = {}) {
    const res = await api.get('/admin/resellers', { params });
    return res;
  },

  async getReseller(id) {
    const res = await api.get(`/admin/resellers/${id}`);
    return res;
  },

  async approveReseller(id) {
    const res = await api.patch(`/admin/resellers/${id}/approve`);
    return res;
  },

  async rejectReseller(id, data) {
    const res = await api.patch(`/admin/resellers/${id}/reject`, data);
    return res;
  },

  async suspendReseller(id, data) {
    const res = await api.patch(`/admin/resellers/${id}/suspend`, data);
    return res;
  },

  async reactivateReseller(id) {
    const res = await api.patch(`/admin/resellers/${id}/reactivate`);
    return res;
  },

  async updateKyc(id, data) {
    const res = await api.patch(`/admin/resellers/${id}/kyc`, data);
    return res;
  },

  async adjustWallet(id, data) {
    const res = await api.post(`/admin/resellers/${id}/wallet/adjust`, data);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Payout Settlements
  // ---------------------------------------------------------------------------
  async listPayouts(params = {}) {
    const res = await api.get('/admin/payouts', { params });
    return res;
  },

  async getPayout(id) {
    const res = await api.get(`/admin/payouts/${id}`);
    return res;
  },

  async exportPayoutsCsv(params = {}) {
    const res = await api.get('/admin/payouts/export', {
      params,
      responseType: 'blob',
    });
    return res;
  },

  async approvePayout(id, data = {}) {
    const res = await api.post(`/admin/payouts/${id}/approve`, data);
    return res;
  },

  async markPayoutPaid(id, data) {
    const res = await api.post(`/admin/payouts/${id}/mark-paid`, data);
    return res;
  },

  async rejectPayout(id, data) {
    const res = await api.post(`/admin/payouts/${id}/reject`, data);
    return res;
  },

  // ---------------------------------------------------------------------------
  // Reselling Orders & Invoices
  // ---------------------------------------------------------------------------
  async listResellingOrders(params = {}) {
    const res = await api.get('/admin/reselling/orders', { params });
    return res;
  },

  async listResellingInvoices(params = {}) {
    const res = await api.get('/admin/reselling/invoices', { params });
    return res;
  },

  // ---------------------------------------------------------------------------
  // Settings & Configuration
  // ---------------------------------------------------------------------------
  async getSettings() {
    const res = await api.get('/admin/settings');
    return res;
  },

  async updateSettings(data) {
    const res = await api.patch('/admin/settings/reselling', data);
    return res;
  },

  async updateResellingSettings(data) {
    const res = await api.patch('/admin/settings/reselling', data);
    return res;
  },
};

