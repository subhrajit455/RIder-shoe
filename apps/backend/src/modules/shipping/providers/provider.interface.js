/**
 * Shipping Provider Adapter Interface (docs/PLAN.md §13)
 * All courier / aggregator providers (Bigship, mock, etc.) must implement this interface.
 */
class ShippingProviderInterface {
  /**
   * Check serviceability for a delivery pincode
   * @param {Object} params
   * @param {string} params.pickupPincode
   * @param {string} params.deliveryPincode
   * @param {number} [params.weightGrams]
   * @param {boolean} [params.cod]
   * @param {number} [params.declaredValue] // in paise
   * @returns {Promise<{ isServiceable: boolean, codAvailable: boolean, estimatedDays: number, couriers: Array }>}
   */
  async checkServiceability(_params) {
    throw new Error('Method checkServiceability() must be implemented');
  }

  /**
   * Get courier rates for shipping
   * @param {Object} params
   * @param {string} params.pickupPincode
   * @param {string} params.deliveryPincode
   * @param {number} params.weightGrams
   * @param {Object} [params.dimensions]
   * @param {boolean} [params.cod]
   * @param {number} [params.declaredValue] // in paise
   * @returns {Promise<Array<{ courierName: string, courierCompanyId: string, rate: number, estimatedDays: number }>>}
   */
  async getRates(_params) {
    throw new Error('Method getRates() must be implemented');
  }

  /**
   * Create forward shipment
   * @param {Object} params
   * @param {Object} params.order
   * @param {Object} params.shipment
   * @param {Object} [params.pickupLocation]
   * @param {number} [params.codAmount] // in paise
   * @returns {Promise<{ bigshipOrderId: string, awb: string, courier: string, courierCompanyId?: string, labelUrl?: string, manifestUrl?: string, trackingUrl?: string, charges?: Object }>}
   */
  async createShipment(_params) {
    throw new Error('Method createShipment() must be implemented');
  }

  /**
   * Generate / retrieve shipping label URL or stream
   * @param {Object} params
   * @param {string} params.awb
   * @param {string} [params.bigshipOrderId]
   * @returns {Promise<{ labelUrl: string, pdfBase64?: string }>}
   */
  async generateLabel(_params) {
    throw new Error('Method generateLabel() must be implemented');
  }

  /**
   * Generate / retrieve courier manifest
   * @param {Object} params
   * @param {string} params.awb
   * @param {string} [params.bigshipOrderId]
   * @returns {Promise<{ manifestUrl: string }>}
   */
  async generateManifest(_params) {
    throw new Error('Method generateManifest() must be implemented');
  }

  /**
   * Schedule warehouse courier pickup
   * @param {Object} params
   * @param {string} params.awb
   * @param {string} [params.pickupDate]
   * @param {string} [params.pickupTime]
   * @returns {Promise<{ success: boolean, pickupScheduledAt: Date, message?: string }>}
   */
  async schedulePickup(_params) {
    throw new Error('Method schedulePickup() must be implemented');
  }

  /**
   * Live track shipment by AWB
   * @param {Object} params
   * @param {string} params.awb
   * @param {string} [params.bigshipOrderId]
   * @returns {Promise<{ status: string, rawStatus: string, trackingEvents: Array, deliveredAt?: Date, pickedUpAt?: Date }>}
   */
  async track(_params) {
    throw new Error('Method track() must be implemented');
  }

  /**
   * Cancel shipment before pickup
   * @param {Object} params
   * @param {string} params.awb
   * @param {string} [params.bigshipOrderId]
   * @returns {Promise<{ success: boolean, cancelledAt: Date, message?: string }>}
   */
  async cancel(_params) {
    throw new Error('Method cancel() must be implemented');
  }

  /**
   * Parse tracking webhook payload
   * @param {Object} payload
   * @param {Object} [headers]
   * @returns {{ awb: string, status: string, rawStatus: string, trackingEvents: Array, activity?: string, location?: string, timestamp: Date }}
   */
  parseWebhook(_payload, _headers) {
    throw new Error('Method parseWebhook() must be implemented');
  }
}

module.exports = ShippingProviderInterface;

