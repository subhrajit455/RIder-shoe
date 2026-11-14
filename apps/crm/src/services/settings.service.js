import { api } from './api';

export const settingsService = {
  async getSettings() {
    const res = await api.get('/admin/settings');
    return res;
  },

  async updateSection(section, data) {
    const res = await api.patch(`/admin/settings/${section}`, data);
    return res;
  },
};

export default settingsService;

