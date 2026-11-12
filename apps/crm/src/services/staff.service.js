import { api } from './api';

export const staffService = {
  /**
   * List staff with pagination and search filters
   * @param {Object} params - { page, limit, role, status, search }
   */
  async listStaff(params = {}) {
    const res = await api.get('/admin/staff', { params });
    return res;
  },

  /**
   * Create new staff member
   * @param {Object} data - { name, email, password, phone, role, permissions }
   */
  async createStaff(data) {
    const res = await api.post('/admin/staff', data);
    return res.data;
  },

  /**
   * Get single staff by ID
   * @param {string} id
   */
  async getStaffById(id) {
    const res = await api.get(`/admin/staff/${id}`);
    return res.data;
  },

  /**
   * Update staff details or permissions
   * @param {string} id
   * @param {Object} data - { name, phone, permissions }
   */
  async updateStaff(id, data) {
    const res = await api.patch(`/admin/staff/${id}`, data);
    return res.data;
  },

  /**
   * Deactivate staff access
   * @param {string} id
   */
  async deactivateStaff(id) {
    const res = await api.patch(`/admin/staff/${id}/deactivate`);
    return res.data;
  },

  /**
   * Reactivate staff access
   * @param {string} id
   */
  async reactivateStaff(id) {
    const res = await api.patch(`/admin/staff/${id}/reactivate`);
    return res.data;
  },
};

