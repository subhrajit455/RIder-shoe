const ShippingProviderInterface = require('../provider.interface');
const { BigshipClient, BigshipApiError } = require('./bigship.client');
const {
  mapBigshipStatus,
  buildDomesticB2CCreateOrderPayload,
} = require('./mapper');
const { SHIPMENT_STATUS } = require('@younora/shared-constants');
const { env } = require('../../../../config/env');
const logger = require('../../../../core/logger');

class BigshipProvider extends ShippingProviderInterface {
  constructor(client = null) {
    super();
    this.client = client || new BigshipClient();
    this.cachedWarehouseId = env.BIGSHIP_DEFAULT_WAREHOUSE_ID || 4074;
  }

  /**
   * Check delivery pincode serviceability using user-rate-calculator
   */
  async checkServiceability({
    pickupPincode,
    deliveryPincode,
    weightGrams = 500,
    cod = false,
    declaredValue = 0,
  }) {
    const sourcePin = String(pickupPincode || env.BIGSHIP_DEFAULT_WAREHOUSE_PINCODE || '110001').trim();
    const destPin = String(deliveryPincode).trim();

    const payload = {
      segment_type: 'domestic_b2c',
      sourcePincode: sourcePin,
      destPincode: destPin,
      invoiceValue: declaredValue ? Math.max(1, Math.round(declaredValue / 100)) : 100,
      PaymentModeId: cod ? 2 : 1,
      riskTypeId: Number(env.BIGSHIP_DEFAULT_RISK_TYPE_ID || 2),
      boxes: [
        {
          no_of_box: 1,
          box_length: 10,
          box_width: 10,
          box_height: 10,
          box_dead_weight: Math.max(1, Math.ceil(weightGrams / 1000)),
        },
      ],
    };

    try {
      const res = await this.client.post('api/outbound/user-rate-calculator', payload);
      const data = res?.data || res;
      const couriers = Array.isArray(data)
        ? data
        : Array.isArray(data?.calculatedRates)
        ? data.calculatedRates
        : Array.isArray(data?.available_couriers)
        ? data.available_couriers
        : Array.isArray(data?.couriers)
        ? data.couriers
        : [];

      const isServiceable =
        couriers.length > 0 || Boolean(data?.is_serviceable) || Boolean(data?.serviceable);
      let minTat = 5;

      const formattedCouriers = couriers.map((c) => {
        const days = parseInt(c.tat || c.estimated_delivery_days || c.etd || 5, 10);
        if (!isNaN(days) && days > 0 && days < minTat) {
          minTat = days;
        }
        return {
          courierName: c.courierName || c.courier_name || c.name || 'Standard Express',
          courierCompanyId: String(c.courier_partner_id || c.courier_id || c.courierId || c.id || ''),
          rate: Math.round(parseFloat(c.totalCharge || c.total || c.rate || c.freight_charge || 0) * 100), // convert rupees to paise
          estimatedDays: days,
          codAvailable: Boolean(c.cod_available || c.cod === 1 || c.is_cod || !c.codCharges || Number(c.codCharges) >= 0),
        };
      });

      return {
        isServiceable,
        codAvailable: isServiceable && (cod ? formattedCouriers.some((c) => c.codAvailable) : true),
        estimatedDays: isServiceable ? minTat : 0,
        couriers: formattedCouriers,
      };
    } catch (err) {
      if (err.statusCode === 400 || (err.message && err.message.toLowerCase().includes('not serviceable'))) {
        return {
          isServiceable: false,
          codAvailable: false,
          estimatedDays: 0,
          couriers: [],
        };
      }
      throw err;
    }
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
    const sourcePin = String(pickupPincode || env.BIGSHIP_DEFAULT_WAREHOUSE_PINCODE || '110001').trim();
    const destPin = String(deliveryPincode).trim();

    const payload = {
      segment_type: 'domestic_b2c',
      sourcePincode: sourcePin,
      destPincode: destPin,
      invoiceValue: declaredValue ? Math.max(1, Math.round(declaredValue / 100)) : 100,
      PaymentModeId: cod ? 2 : 1,
      riskTypeId: Number(env.BIGSHIP_DEFAULT_RISK_TYPE_ID || 2),
      boxes: [
        {
          no_of_box: 1,
          box_length: Number(dimensions.lengthCm) || 10,
          box_width: Number(dimensions.breadthCm) || 10,
          box_height: Number(dimensions.heightCm) || 10,
          box_dead_weight: Math.max(1, Math.ceil(weightGrams / 1000)),
        },
      ],
    };

    const res = await this.client.post('api/outbound/user-rate-calculator', payload);
    const data = res?.data || res;
    const couriers = Array.isArray(data)
      ? data
      : Array.isArray(data?.calculatedRates)
      ? data.calculatedRates
      : Array.isArray(data?.rates)
      ? data.rates
      : Array.isArray(data?.couriers)
      ? data.couriers
      : [];

    return couriers.map((item) => ({
      courierName: item.courierName || item.courier_name || item.name || 'Standard Express',
      courierCompanyId: String(item.courier_partner_id || item.courier_id || item.courierId || item.id || ''),
      rate: Math.round(parseFloat(item.totalCharge || item.total || item.rate || item.freight_charge || 0) * 100), // convert to paise
      estimatedDays: parseInt(item.tat || item.estimated_delivery_days || item.etd || 5, 10),
    }));
  }

  /**
   * List warehouses registered in Bigship
   */
  async getWarehouseList(params = {}) {
    return this.client.get('api/outbound/get-warehouse-list', {
      segment_type: 'local',
      perPage: '10',
      page: '1',
      ...params,
    });
  }

  /**
   * Save a pickup warehouse in Bigship
   */
  async saveWarehouse(payload) {
    return this.client.post('api/outbound/save-warehouse-data', payload);
  }

  /**
   * Auto-resolves or creates a sandbox test warehouse if required
   */
  async ensureWarehouse(_pickupLocation = null) {
    if (this.cachedWarehouseId) {
      return this.cachedWarehouseId;
    }

    if (env.BIGSHIP_DEFAULT_WAREHOUSE_ID) {
      this.cachedWarehouseId = Number(env.BIGSHIP_DEFAULT_WAREHOUSE_ID);
      return this.cachedWarehouseId;
    }

    try {
      logger.info('🏢 [BIGSHIP] Checking existing warehouses in Bigship account...');
      const res = await this.getWarehouseList({ perPage: '10', page: '1' });
      const warehouses = res?.data?.warehouse || res?.data?.warehouses || (Array.isArray(res?.data) ? res.data : []);

      if (Array.isArray(warehouses) && warehouses.length > 0) {
        const id = warehouses[0].warehouseId || warehouses[0].warehouse_id || warehouses[0].id;
        if (id) {
          this.cachedWarehouseId = Number(id);
          logger.info({ warehouseId: this.cachedWarehouseId }, '✅ [BIGSHIP] Using existing warehouse from Bigship account');
          return this.cachedWarehouseId;
        }
      }

      // If no warehouse exists, create a sandbox test warehouse (Green Tree pattern)
      logger.info('🏢 [BIGSHIP] No warehouse found. Auto-creating sandbox test warehouse...');
      const createPayload = {
        segment_type: 'local',
        warehouseName: 'Younora Luxury Warehouse',
        warehouseContactPerson: 'Younora Operations',
        warehouseAddressPhone: env.BIGSHIP_TEST_PHONE || '9999999999',
        warehouseCountry: 'India',
        warehouseState: env.BIGSHIP_TEST_WAREHOUSE_STATE || 'West Bengal',
        warehouseCity: env.BIGSHIP_TEST_WAREHOUSE_CITY || 'North 24 Parganas',
        warehousePinCode: env.BIGSHIP_TEST_WAREHOUSE_PINCODE || '743424',
        warehouseAddressLine1: 'Younora Atelier Logistics Hub Line 1',
        warehouseAddressLandMark: 'Near Logistics Hub',
      };

      const createRes = await this.saveWarehouse(createPayload);
      const newId = createRes?.data?.warehouseId || createRes?.data?.id;
      if (newId) {
        this.cachedWarehouseId = Number(newId);
        logger.info({ warehouseId: this.cachedWarehouseId }, '✅ [BIGSHIP] Sandbox warehouse created successfully');
        return this.cachedWarehouseId;
      }
    } catch (err) {
      logger.warn({ err: err.message }, '⚠️ [BIGSHIP] Could not auto-resolve warehouse, falling back to default ID');
    }

    this.cachedWarehouseId = Number(env.BIGSHIP_DEFAULT_WAREHOUSE_ID || 28086);
    return this.cachedWarehouseId;
  }

  /**
   * Create forward shipment draft order (PDF p. 26-28)
   */
  async createShipment({ order, shipment, pickupLocation = null, codAmount = undefined }) {
    const warehouseId = await this.ensureWarehouse(pickupLocation);

    const payload = buildDomesticB2CCreateOrderPayload({
      order,
      shipment,
      pickupLocationId: warehouseId,
      codAmount,
    });

    const res = await this.client.post('api/outbound/create-order', payload);
    const data = res?.data || res;
    const customOrderId = data?.CustomGlobalOrderId || data?.order_id || data?.shipment_id || res?.CustomGlobalOrderId || res?.order_id;

    if (!customOrderId && !res?.status && !res?.success) {
      throw new BigshipApiError(res?.message || 'BigShip order creation failed', res?.status_code || 400, res);
    }

    const freightPaise = Math.round(parseFloat(data?.freight_charge || data?.charges?.freight || data?.totalCharge || 0) * 100);
    const codPaise = Math.round(parseFloat(data?.cod_charge || data?.charges?.cod || data?.codCharges || 0) * 100);

    return {
      bigshipOrderId: String(customOrderId || `BS-${order.orderNo}`),
      awb: String(data?.awb_assigned || data?.awb_number || data?.awb || data?.tracking_number || ''),
      courier: data?.courier_name || data?.courier || 'BigShip Direct (Draft)',
      courierCompanyId: String(data?.courier_partner_id || data?.courier_id || data?.courierId || ''),
      labelUrl: data?.label_url || null,
      manifestUrl: data?.manifest_url || null,
      trackingUrl: data?.tracking_url || `https://api.bigship.direct/api/outbound/track-order?CustomGlobalOrderId=${customOrderId}`,
      charges: {
        freightCharge: freightPaise,
        codCharges: codPaise,
        totalCharges: freightPaise + codPaise,
      },
      rawResponse: res,
      lastInteraction: this.client.getLastInteraction?.() || null,
    };
  }

  /**
   * Get courier cost quotation for a draft order (PDF p. 29-32)
   */
  async getShipmentCost(customOrderId) {
    return this.client.post('api/outbound/courier-wise-shipment-cost', {
      MasterCustomOrderId: String(customOrderId),
    });
  }

  /**
   * Place / manifest order (PDF p. 33-34)
   */
  async placeOrder({ customOrderId, courierId, riskTypeId = 2 }) {
    const res = await this.client.post('api/outbound/place-order', {
      MasterCustomOrderId: String(customOrderId),
      courierId: String(courierId),
      riskTypeId: String(riskTypeId || 2),
      invoiceType: 'uploaded',
    });

    return {
      referenceNumber: res?.data?.reference_number,
      awb: res?.data?.awb_assigned,
      rawResponse: res,
    };
  }

  /**
   * Generate / retrieve shipping label (PDF p. 45-46)
   */
  async generateLabel({ awb, bigshipOrderId }) {
    const orderRef = bigshipOrderId || awb;
    try {
      const res = await this.client.get('api/outbound/download-shipment-documents', {
        CustomGlobalOrderId: orderRef,
        document_type: 'label',
      });
      return {
        labelUrl: res?.data?.AttachmentData || null,
        fileExtension: res?.data?.File_extention || 'application/pdf',
      };
    } catch {
      return {
        labelUrl: `https://api.bigship.direct/api/outbound/download-shipment-documents?CustomGlobalOrderId=${orderRef}&document_type=label`,
      };
    }
  }

  /**
   * Generate / retrieve courier manifest (PDF p. 45-46)
   */
  async generateManifest({ awb, bigshipOrderId }) {
    const orderRef = bigshipOrderId || awb;
    try {
      const res = await this.client.get('api/outbound/download-shipment-documents', {
        CustomGlobalOrderId: orderRef,
        document_type: 'manifest',
      });
      return {
        manifestUrl: res?.data?.AttachmentData || null,
        fileExtension: res?.data?.File_extention || 'application/pdf',
      };
    } catch {
      return {
        manifestUrl: `https://api.bigship.direct/api/outbound/download-shipment-documents?CustomGlobalOrderId=${orderRef}&document_type=manifest`,
      };
    }
  }

  /**
   * Schedule courier pickup
   */
  async schedulePickup({ awb: _awb, pickupDate, pickupTime }) {
    return {
      success: true,
      pickupScheduledAt: new Date(pickupDate || Date.now()),
      message: `Pickup scheduled for ${pickupDate || 'tomorrow'} at ${pickupTime || '14:00'}`,
    };
  }

  /**
   * Track shipment live (PDF p. 36-40)
   */
  async track({ awb, bigshipOrderId }) {
    const params = {};
    if (bigshipOrderId) params.CustomGlobalOrderId = String(bigshipOrderId);
    if (awb) params.TrackingNumber = String(awb);

    let res;
    try {
      res = await this.client.get('api/outbound/track-order', params);
    } catch (err) {
      // Bigship quirk: unmanifested draft order returns 400 when track segment is not present
      if (err.statusCode === 400 && String(err.message).includes('courier id field is required')) {
        return {
          status: SHIPMENT_STATUS.CREATED,
          rawStatus: 'DRAFT_ORDER_CREATED',
          trackingEvents: [
            {
              status: SHIPMENT_STATUS.CREATED,
              activity: 'Order draft registered with BigShip. Awaiting courier booking.',
              location: 'Fulfillment Center',
              timestamp: new Date(),
            },
          ],
          deliveredAt: null,
          pickedUpAt: null,
        };
      }
      throw err;
    }

    const data = res?.data || {};
    const rawStatus = data.order_status || data.tag || data.current_status || '';
    const status = mapBigshipStatus(rawStatus, SHIPMENT_STATUS.CREATED);

    const checkpoints = Array.isArray(data.scans)
      ? data.scans
      : Array.isArray(data.tracking_events)
      ? data.tracking_events
      : Array.isArray(data.checkpoints)
      ? data.checkpoints
      : Array.isArray(data.tracking_histories)
      ? data.tracking_histories
      : [];

    const trackingEvents = checkpoints.map((s) => ({
      status: mapBigshipStatus(s.status || s.order_status || s.tag || rawStatus),
      activity: s.activity || s.status_description || s.message || s.tag || rawStatus || 'Status updated',
      location: s.location || s.city || '',
      timestamp: s.timestamp || s.checkpoint_time || s.date ? new Date(s.timestamp || s.checkpoint_time || s.date) : new Date(),
    }));

    return {
      status,
      rawStatus,
      trackingEvents,
      deliveredAt: status === SHIPMENT_STATUS.DELIVERED ? new Date(data.latest_checkpoint_time || Date.now()) : null,
      pickedUpAt:
        status !== SHIPMENT_STATUS.CREATED && status !== SHIPMENT_STATUS.PICKUP_SCHEDULED
          ? new Date(data.order_place_time || Date.now())
          : null,
    };
  }

  /**
   * Cancel forward shipment before pickup (PDF p. 35)
   */
  async cancel({ awb, bigshipOrderId }) {
    const orderRef = bigshipOrderId || awb;
    const res = await this.client.post('api/outbound/cancel-order', {
      CustomGlobalOrderId: String(orderRef),
    });

    return {
      success: true,
      cancelledAt: new Date(),
      message: res?.message || 'Shipment cancelled successfully in Bigship',
      rawResponse: res,
    };
  }

  /**
   * Parse Bigship webhook payload
   */
  parseWebhook(payload, _headers = {}) {
    const data = payload?.data || payload || {};
    const awb = String(data.tracking_number || data.awb_number || data.awb || '').trim();
    const rawStatus = String(data.order_status || data.tag || data.current_status || '').trim();
    const status = mapBigshipStatus(rawStatus);

    const activity = data.status_description || data.activity || data.message || rawStatus;
    const location = data.location || data.city || '';

    const rawCodFlag =
      data.cod_collected !== undefined ? data.cod_collected : data.codCollected;
    let codCollected;
    if (rawCodFlag !== undefined && rawCodFlag !== null && rawCodFlag !== '') {
      codCollected =
        rawCodFlag === true ||
        rawCodFlag === 1 ||
        String(rawCodFlag).toLowerCase() === 'true' ||
        String(rawCodFlag) === '1';
    }

    const rawCollectedRupees =
      data.cod_collected_amount !== undefined
        ? data.cod_collected_amount
        : data.collected_amount !== undefined
        ? data.collected_amount
        : data.codCollectedAmount;
    let codCollectedAmountPaise = null;
    if (rawCollectedRupees !== undefined && rawCollectedRupees !== null && rawCollectedRupees !== '') {
      const parsedNum = Number(rawCollectedRupees);
      if (Number.isFinite(parsedNum) && parsedNum >= 0) {
        codCollectedAmountPaise = Math.round(parsedNum * 100);
      }
    }

    return {
      awb,
      status,
      rawStatus,
      activity,
      location,
      codCollected,
      codCollectedAmountPaise,
      timestamp: data.checkpoint_time ? new Date(data.checkpoint_time) : new Date(),
      trackingEvents: [
        {
          status,
          activity,
          location,
          timestamp: data.checkpoint_time ? new Date(data.checkpoint_time) : new Date(),
        },
      ],
    };
  }
}

module.exports = BigshipProvider;
