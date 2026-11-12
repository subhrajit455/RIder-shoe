import { api } from './api';

export const dashboardService = {
  /**
   * Fetch comprehensive administrative executive dashboard metrics
   * @param {Object} params - { period: '1d' | '7d' | '30d' | 'custom', startDate, endDate }
   */
  async getSummary(params = {}) {
    const res = await api.get('/admin/dashboard/summary', { params });
    return res.data;
  },
};

export default dashboardService;

