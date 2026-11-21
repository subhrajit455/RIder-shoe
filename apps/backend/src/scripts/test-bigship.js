/* eslint-disable no-console */
/**
 * apps/backend/src/scripts/test-bigship.js
 *
 * Standalone BigShip testing harness for Younora.
 * Tests BigShip Unified Outbound APIs in isolation with full request/response logging.
 *
 * Usage:
 *   node apps/backend/src/scripts/test-bigship.js login
 *   node apps/backend/src/scripts/test-bigship.js profile
 *   node apps/backend/src/scripts/test-bigship.js warehouse:list
 *   node apps/backend/src/scripts/test-bigship.js warehouse:create
 *   node apps/backend/src/scripts/test-bigship.js payment-modes
 *   node apps/backend/src/scripts/test-bigship.js risk-types
 *   node apps/backend/src/scripts/test-bigship.js rate-calc [destPincode]
 *   node apps/backend/src/scripts/test-bigship.js test-order
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { BigshipClient } = require('../modules/shipping/providers/bigship/bigship.client');
const BigshipProvider = require('../modules/shipping/providers/bigship/bigship.provider');
const { env } = require('../config/env');

const client = new BigshipClient();
const provider = new BigshipProvider(client);

function printHeader(title) {
  console.log('\n' + '='.repeat(70));
  console.log(`📦 ${title}`);
  console.log('='.repeat(70));
}

function printJson(label, obj) {
  console.log(`\n--- ${label} ---`);
  console.log(JSON.stringify(obj, null, 2));
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  try {
    switch (command) {
      case 'login': {
        printHeader('TEST: Login & Token Acquisition');
        const token = await client.getAuthToken();
        console.log('✅ Authentication succeeded.');
        console.log('Token (first 30 chars):', token.slice(0, 30) + '...');
        if (client.walletInfo) {
          console.log(`Wallet Balance: ${client.walletInfo.kycCurrency || '₹'}${client.walletInfo.Balance}`);
        }
        break;
      }

      case 'profile': {
        printHeader('TEST: Get Profile (Auth check + Wallet balance)');
        const res = await client.get('api/outbound/profile');
        printJson('Profile Response', res);
        break;
      }

      case 'warehouse:list': {
        printHeader('TEST: List Pickup Warehouses');
        const res = await provider.getWarehouseList({
          page: '1',
          perPage: '10',
          segment_type: 'local',
        });
        printJson('Warehouse List', res);
        break;
      }

      case 'warehouse:create': {
        printHeader('TEST: Create Test Pickup Warehouse in Delhi (110001)');
        const payload = {
          segment_type: 'local',
          warehouseName: 'Younora Test Warehouse',
          warehouseContactPerson: 'Younora Operations',
          warehouseAddressPhone: env.BIGSHIP_TEST_PHONE || '9999999999',
          warehouseCountry: 'India',
          warehouseState: env.BIGSHIP_TEST_WAREHOUSE_STATE || 'Delhi',
          warehouseCity: env.BIGSHIP_TEST_WAREHOUSE_CITY || 'Delhi',
          warehousePinCode: env.BIGSHIP_TEST_WAREHOUSE_PINCODE || '110001',
          warehouseAddressLine1: 'Connaught Place Atelier Suite 101',
          warehouseAddressLandMark: 'Near Regal Cinema',
        };
        printJson('Warehouse Payload', payload);
        const res = await provider.saveWarehouse(payload);
        printJson('Create Warehouse Response', res);
        if (res?.data?.warehouseId) {
          console.log(`\n👉 Set BIGSHIP_DEFAULT_WAREHOUSE_ID=${res.data.warehouseId} in your .env!`);
        }
        break;
      }

      case 'payment-modes': {
        printHeader('TEST: Get Payment Modes for domestic_b2c');
        const res = await client.get('api/outbound/get-payment-mode', {
          segment_type: 'domestic_b2c',
        });
        printJson('Payment Modes', res);
        break;
      }

      case 'risk-types': {
        printHeader('TEST: Get Risk Types');
        const res = await client.get('api/outbound/domestic/risk-types');
        printJson('Risk Types', res);
        break;
      }

      case 'rate-calc': {
        const destPincode = args[0] || env.BIGSHIP_TEST_DEST_PINCODE || '400001';
        printHeader(`TEST: Rate Calculator & Serviceability for destination ${destPincode}`);
        const res = await provider.checkServiceability({
          pickupPincode: env.BIGSHIP_DEFAULT_WAREHOUSE_PINCODE || '110001',
          deliveryPincode: destPincode,
          weightGrams: 1000,
          cod: false,
          declaredValue: 250000, // ₹2,500
        });
        printJson('Serviceability & Couriers', res);
        break;
      }

      case 'test-order': {
        printHeader('TEST: Create Mock B2C Draft Order');
        const mockOrder = {
          orderNo: `TEST-YNR-${Date.now().toString().slice(-6)}`,
          createdAt: new Date(),
          payment: { method: 'PREPAID' },
          items: [
            {
              name: 'Pure Mulberry Silk Banarasi Dupatta',
              hsnCode: '6204',
              qty: 1,
              sellingPrice: 150000, // ₹1,500
            },
          ],
          shippingAddress: {
            name: 'Priya Sharma',
            phone: env.BIGSHIP_TEST_PHONE || '9999999999',
            email: 'priya.sharma@example.com',
            line1: 'B-402 Oberoi Woods Towers, Western Express Hwy',
            line2: 'Goregaon East',
            landmark: 'Near Hub Mall',
            city: env.BIGSHIP_TEST_DEST_CITY || 'Mumbai',
            state: env.BIGSHIP_TEST_DEST_STATE || 'Maharashtra',
            pincode: env.BIGSHIP_TEST_DEST_PINCODE || '400001',
          },
        };
        const mockShipment = {
          weight: 500,
          dimensions: { lengthCm: 25, breadthCm: 20, heightCm: 5 },
        };

        const res = await provider.createShipment({
          order: mockOrder,
          shipment: mockShipment,
        });
        printJson('Created BigShip Draft Order', res);
        break;
      }

      default:
        console.log(`
BigShip Test Harness - Younora
Commands:
  login              - Test authentication & print token
  profile            - Fetch user profile & wallet balance
  warehouse:list     - List all registered warehouses
  warehouse:create   - Create sandbox test warehouse (Delhi 110001)
  payment-modes      - List supported payment modes
  risk-types         - List supported risk types
  rate-calc [pincode]- Check serviceability & courier rates
  test-order         - Create a mock B2C draft order
`);
        break;
    }
  } catch (err) {
    console.error('\n❌ Execution Error:');
    console.error(err.message);
    if (err.details) {
      console.error('\nDetails:', JSON.stringify(err.details, null, 2));
    }
  }
}

main();
