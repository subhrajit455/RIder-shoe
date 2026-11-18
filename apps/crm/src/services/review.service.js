import { api } from './api';

export const reviewService = {
  async listReviews(params = {}) {
    const res = await api.get('/admin/reviews', { params });
    return res;
  },

  async updateReviewStatus(id, data) {
    const res = await api.patch(`/admin/reviews/${id}/status`, data);
    return res;
  },

  async replyToReview(id, data) {
    const res = await api.post(`/admin/reviews/${id}/reply`, data);
    return res;
  },

  async deleteReview(id) {
    const res = await api.delete(`/admin/reviews/${id}`);
    return res;
  },

  async bulkUpdateStatus(data) {
    const res = await api.post('/admin/reviews/bulk-status', data);
    return res;
  },
};

