import { api } from './api';

export const reportsService = {
  async getReport(reportType, params = {}) {
    const res = await api.get(`/admin/reports/${reportType}`, { params });
    return res;
  },

  async exportReportCsv(reportType, params = {}) {
    const res = await api.get(`/admin/reports/${reportType}`, {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    });
    return res;
  },
};

export default reportsService;

