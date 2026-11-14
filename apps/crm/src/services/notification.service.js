import { api } from './api';

export const notificationService = {
  async listNotifications(params = {}) {
    const res = await api.get('/notifications', { params });
    return res;
  },

  async getUnreadCount() {
    const res = await api.get('/notifications/unread-count');
    return res;
  },

  async markAllRead() {
    const res = await api.patch('/notifications/read-all');
    return res;
  },

  async markRead(id) {
    const res = await api.patch(`/notifications/${id}/read`);
    return res;
  },

  async deleteNotification(id) {
    const res = await api.delete(`/notifications/${id}`);
    return res;
  },
};

export default notificationService;

