const ShippingProviderInterface = require('../provider.interface');
const { BigshipClient } = require('./bigship.client');
const { mapBigshipStatus } = require('./mapper');
const { SHIPMENT_STATUS } = require('@younora/shared-constants');

class BigshipProvider extends ShippingProviderInterface {
  constructor(client = null) {
    super();
    this.client = client || new BigshipClient();
  }

  /**
   * Check delivery pincode serviceability
   */
  async checkServiceability({
    pickupPincode,
    deliveryPincode,
    weightGrams = 500,
    cod = false,
    declaredValue = 0,
  }) {
    const payload = {
      pickup_pincode: String(pickupPincode).trim(),
      delivery_pincode: String(deliveryPincode).trim(),
      weight: (weightGrams / 1000).toFixed(2), // in kg
      cod: cod ? 1 : 0,
      declared_value: declaredValue ? Math.round(declaredValue / 100) : 0,
    };

    const res = await this.client.post('/api/check-serviceability', payload);
    const data = res.data || res;

    const couriers = Array.isArray(data.couriers)
      ? data.couriers
      : Array.isArray(data.available_couriers)
      ? data.available_couriers
      : [];

    const isServiceable =
      Boolean(data.is_serviceable) || Boolean(data.serviceable) || couriers.length > 0;

    let codAvailable = false;
    let minEstimatedDays = 5;

    for (const c of couriers) {
      if (c.cod_available || c.cod === 1 || c.is_cod) {
        codAvailable = true;
      }
      const days = parseInt(c.estimated_delivery_days || c.etd || 5, 10);
      if (!isNaN(days) && days > 0 && days < minEstimatedDays) {
        minEstimatedDays = days;
      }
    }

    return {
      isServiceable,
      codAvailable: isServiceable && (cod ? codAvailable : true),
      estimatedDays: isServiceable ? minEstimatedDays : 0,
      couriers: couriers.map((c) => ({
        courierName: c.courier_name || c.name || 'Standard Courier',
        courierCompanyId: String(c.courier_id || c.id || ''),
        codAvailable: Boolean(c.cod_available || c.cod === 1 || c.is_cod),
        estimatedDays: parseInt(c.estimated_delivery_days || c.etd || 5, 10),
      })),
    };
  }

  /**
   * Get rates from available courier partners
   */
  async getRates({
    pickupPincode,
    deliveryPincode,
    weightGrams = 500,
    dimensions = {},
    cod = false,
    declaredValue = 0,
  }) {
    const payload = {
      pickup_pincode: String(pickupPincode).trim(),
      delivery_pincode: String(deliveryPincode).trim(),
      weight: (weightGrams / 1000).toFixed(2),
      length: dimensions.lengthCm || 30,
      breadth: dimensions.breadthCm || 25,
      height: dimensions.heightCm || 5,
      cod: cod ? 1 : 0,
      declared_value: declaredValue ? Math.round(declaredValue / 100) : 0,
    };

    const res = await this.client.post('/api/rate-calculator', payload);
    const data = res.data || res;
    const list = Array.isArray(data.rates)
      ? data.rates
      : Array.isArray(data.couriers)
      ? data.couriers
      : [];

    return list.map((item) => ({
      courierName: item.courier_name || item.name || 'Standard Courier',
      courierCompanyId: String(item.courier_id || item.id || ''),
      rate: Math.round(parseFloat(item.rate || item.freight_charge || 0) * 100), // convert to paise
      estimatedDays: parseInt(item.estimated_delivery_days || item.etd || 5, 10),
    }));
  }

  /**
   * Create forward shipment order
   */
  async createShipment({ order, shipment, pickupLocation = 'Default Warehouse', codAmount = 0 }) {
    const payload = {
      order_id: order.orderNo,
      pickup_location: pickupLocation,
      shipping_details: {
        name: order.shippingAddress.name,
        phone: order.shippingAddress.phone,
        address: order.shippingAddress.line1,
        address_2: order.shippingAddress.line2 || '',
        city: order.shippingAddress.city,
        state: order.shippingAddress.state,
        pincode: order.shippingAddress.pincode,
        country: order.shippingAddress.country || 'IN',
      },
      package_details: {
        weight: ((shipment.weight || 500) / 1000).toFixed(2), // kg
        length: shipment.dimensions?.lengthCm || 30,
        breadth: shipment.dimensions?.breadthCm || 25,
        height: shipment.dimensions?.heightCm || 5,
      },
      order_items: order.items.map((item) => ({
        name: item.name,
        sku: item.sku,
        units: item.qty,
        selling_price: Math.round((item.resalePrice || item.sellingPrice) / 100),
      })),
      payment_type: order.payment.method === 'COD' ? 'COD' : 'PREPAID',
      collectable_amount: order.payment.method === 'COD' ? Math.round(codAmount / 100) : 0,
    };

    let res;
    try {
      res = await this.client.post('/api/order/add/single', payload);
    } catch (err) {
      if (err.statusCode === 404) {
        res = await this.client.post('/api/create-order', payload);
      } else {
        throw err;
      }
    }
    const data = res.data || res;

    const freightPaise = Math.round(parseFloat(data.freight_charge || data.charges?.freight || 0) * 100);
    const codPaise = Math.round(parseFloat(data.cod_charge || data.charges?.cod || 0) * 100);

    return {
      bigshipOrderId: String(data.order_id || data.shipment_id || `BS-${order.orderNo}`),
      awb: String(data.awb_number || data.awb || data.tracking_number || ''),
      courier: data.courier_name || data.courier || 'Bigship Express',
      courierCompanyId: String(data.courier_id || ''),
      labelUrl: data.label_url || null,
      manifestUrl: data.manifest_url || null,
      trackingUrl: data.tracking_url || `https://bigship.in/track?awb=${data.awb_number || data.awb || ''}`,
      charges: {
        freightCharge: freightPaise,
        codCharges: codPaise,
        totalCharges: freightPaise + codPaise,
      },
    };
  }

  /**
   * Generate / retrieve shipping label
   */
  async generateLabel({ awb, bigshipOrderId }) {
    const res = await this.client.post('/api/generate-label', {
      awb_numbers: [awb],
      order_id: bigshipOrderId,
    });

    const data = res.data || res;
    return {
      labelUrl: data.label_url || data.url || `https://api.bigship.in/labels/${awb}.pdf`,
      pdfBase64: data.pdf_base64 || null,
    };
  }

  /**
   * Generate / retrieve courier manifest
   */
  async generateManifest({ awb, bigshipOrderId }) {
    const res = await this.client.post('/api/generate-manifest', {
      awb_numbers: [awb],
      order_id: bigshipOrderId,
    });

    const data = res.data || res;
    return {
      manifestUrl: data.manifest_url || data.url || `https://api.bigship.in/manifests/${awb}.pdf`,
    };
  }

  /**
   * Schedule courier pickup
   */
  async schedulePickup({ awb, pickupDate, pickupTime }) {
    const res = await this.client.post('/api/schedule-pickup', {
      awb_numbers: [awb],
      pickup_date: pickupDate || new Date().toISOString().split('T')[0],
      pickup_time: pickupTime || '14:00',
    });

    const data = res.data || res;
    return {
      success: true,
      pickupScheduledAt: data.pickup_scheduled_at ? new Date(data.pickup_scheduled_at) : new Date(),
      message: data.message || 'Pickup scheduled successfully',
    };
  }

  /**
   * Track shipment live
   */
  async track({ awb, bigshipOrderId }) {
    const res = await this.client.get('/api/track', {
      awb,
      order_id: bigshipOrderId,
    });

    const data = res.data || res;
    const rawStatus = data.current_status || data.status || '';
    const status = mapBigshipStatus(rawStatus, SHIPMENT_STATUS.CREATED);

    const rawScans = Array.isArray(data.scans)
      ? data.scans
      : Array.isArray(data.tracking_events)
      ? data.tracking_events
      : [];

    const trackingEvents = rawScans.map((s) => ({
      status: mapBigshipStatus(s.status || s.activity || rawStatus),
      activity: s.activity || s.status_description || s.status || '',
      location: s.location || s.city || '',
      timestamp: s.timestamp || s.date ? new Date(s.timestamp || s.date) : new Date(),
    }));

    return {
      status,
      rawStatus,
      trackingEvents,
      deliveredAt: status === SHIPMENT_STATUS.DELIVERED ? new Date(data.delivered_at || Date.now()) : null,
      pickedUpAt: status !== SHIPMENT_STATUS.CREATED && status !== SHIPMENT_STATUS.PICKUP_SCHEDULED
        ? new Date(data.picked_up_at || Date.now())
        : null,
    };
  }

  /**
   * Cancel forward shipment before pickup
   */
  async cancel({ awb, bigshipOrderId }) {
    const res = await this.client.post('/api/cancel-shipment', {
      awb_numbers: [awb],
      order_id: bigshipOrderId,
    });

    const data = res.data || res;
    return {
      success: true,
      cancelledAt: data.cancelled_at ? new Date(data.cancelled_at) : new Date(),
      message: data.message || 'Shipment cancelled successfully',
    };
  }

  /**
   * Parse Bigship webhook payload
   */
  parseWebhook(payload, _headers = {}) {
    const data = payload.data || payload;
    const awb = String(data.awb_number || data.awb || data.tracking_id || '').trim();
    const rawStatus = String(data.current_status || data.status || '').trim();
    const status = mapBigshipStatus(rawStatus);

    const activity = data.activity || data.status_description || rawStatus;
    const location = data.location || data.city || '';
    const timestamp = data.timestamp || data.updated_at ? new Date(data.timestamp || data.updated_at) : new Date();

    const trackingEvents = [
      {
        status,
        activity,
        location,
        timestamp,
      },
    ];

    return {
      awb,
      status,
      rawStatus,
      activity,
      location,
      timestamp,
      trackingEvents,
    };
  }
}

module.exports = BigshipProvider;

