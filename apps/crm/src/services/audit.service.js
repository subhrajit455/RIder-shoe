import { api } from './api';

export const auditService = {
  async listLogs(params = {}) {
    const res = await api.get('/admin/audit', { params });
    return res;
  },
};

export default auditService;

