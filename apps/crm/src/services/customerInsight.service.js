import { api } from './api';

export const customerInsightService = {
  /**
   * Retrieves paginated customer carts (ported & adapted from reference Green Tree AdminCart)
   * @param {Object} params - { search, page, limit }
   */
  async listAdminCarts(params = {}) {
    const res = await api.get('/admin/cart', { params });
    return res;
  },

  /**
   * Retrieves paginated customer wishlists (ported & adapted from reference Green Tree AdminWishlist)
   * @param {Object} params - { search, page, limit }
   */
  async listAdminWishlists(params = {}) {
    const res = await api.get('/admin/wishlist', { params });
    return res;
  },
};

export default customerInsightService;

