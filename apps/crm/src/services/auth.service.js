import { api, setAdminToken } from './api';

export const authService = {
  /**
   * Admin Login
   * @param {Object} credentials - { email, password }
   * @returns {Promise<{ admin: Object, accessToken: string }>}
   */
  async login({ email, password }) {
    const res = await api.post('/auth/admin/login', { email, password });
    const payload = res.data || res;
    if (payload?.accessToken) {
      setAdminToken(payload.accessToken);
    }
    const adminUser = payload?.user || payload?.admin;
    return {
      accessToken: payload?.accessToken,
      admin: adminUser,
      user: adminUser,
    };
  },

  /**
   * Admin Logout
   */
  async logout() {
    try {
      await api.post('/auth/admin/logout');
    } finally {
      setAdminToken(null);
    }
  },

  /**
   * Fetch current authenticated admin profile
   */
  async getProfile() {
    const res = await api.get('/admin/me');
    return res.data;
  },

  /**
   * Update admin profile
   * @param {Object} data - { name, phone }
   */
  async updateProfile(data) {
    const res = await api.patch('/admin/me', data);
    return res.data;
  },

  /**
   * Change admin password
   * @param {Object} data - { currentPassword, newPassword }
   */
  async changePassword(data) {
    const res = await api.post('/admin/me/change-password', data);
    return res.data;
  },
};

