/**
 * Younora Analytics & E-Commerce Event Service
 * Privacy-first event dispatcher bridging with Google Analytics 4 (gtag) and Meta Pixel (fbq).
 */

class AnalyticsService {
  constructor() {
    this.isProd = typeof globalThis !== 'undefined' ? globalThis.process?.env?.NODE_ENV === 'production' : false;
  }

  /**
   * Track Page View
   */
  pageView(path, title) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'page_view', {
        page_path: path,
        page_title: title,
      });
    }
    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'PageView');
    }
  }

  /**
   * Track Product Detail View
   */
  viewItem(product) {
    if (!product) return;
    const priceRupees = (product.priceRange?.min || product.price || 0) / 100;

    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'view_item', {
        currency: 'INR',
        value: priceRupees,
        items: [
          {
            item_id: product._id || product.id,
            item_name: product.name || product.title,
            item_brand: product.brand || 'Younora',
            item_category: product.category?.name || 'Couture',
            price: priceRupees,
          },
        ],
      });
    }

    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'ViewContent', {
        content_ids: [product._id || product.id],
        content_name: product.name || product.title,
        content_type: 'product',
        value: priceRupees,
        currency: 'INR',
      });
    }
  }

  /**
   * Track Add To Cart
   */
  addToCart(item) {
    if (!item) return;
    const priceRupees = (item.pricePaise || item.price || 0) / 100;

    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'add_to_cart', {
        currency: 'INR',
        value: priceRupees * (item.qty || 1),
        items: [
          {
            item_id: item.productId || item._id,
            item_name: item.name || item.title,
            price: priceRupees,
            quantity: item.qty || 1,
          },
        ],
      });
    }

    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'AddToCart', {
        content_ids: [item.productId || item._id],
        content_name: item.name || item.title,
        content_type: 'product',
        value: priceRupees * (item.qty || 1),
        currency: 'INR',
      });
    }
  }

  /**
   * Track Checkout Initiation
   */
  beginCheckout(items, totalAmountPaise) {
    const totalRupees = (totalAmountPaise || 0) / 100;

    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'begin_checkout', {
        currency: 'INR',
        value: totalRupees,
        items: (items || []).map((it) => ({
          item_id: it.productId || it._id,
          item_name: it.name || it.title,
          quantity: it.qty || 1,
        })),
      });
    }

    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'InitiateCheckout', {
        value: totalRupees,
        currency: 'INR',
        num_items: (items || []).length,
      });
    }
  }

  /**
   * Track Successful Purchase
   */
  purchase(order) {
    if (!order) return;
    const totalRupees = (order.grandTotal || order.totalAmount || 0) / 100;

    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'purchase', {
        transaction_id: order.orderNo || order._id,
        value: totalRupees,
        currency: 'INR',
        tax: (order.taxAmount || 0) / 100,
        shipping: (order.shippingFee || 0) / 100,
        items: (order.items || order.lineItems || []).map((it) => ({
          item_id: it.productId || it._id,
          item_name: it.title || it.productName,
          quantity: it.quantity || 1,
        })),
      });
    }

    if (typeof window !== 'undefined' && window.fbq) {
      window.fbq('track', 'Purchase', {
        value: totalRupees,
        currency: 'INR',
        content_type: 'product',
      });
    }
  }

  /**
   * Track Reseller Share Interaction
   */
  resellerShare(productSlug, method) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'share', {
        method: method || 'native',
        content_type: 'product',
        item_id: productSlug,
      });
    }
  }
}

export const analytics = new AnalyticsService();
export default analytics;

