const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const Invoice = require('../../src/modules/orders/models/invoice.model');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const invoiceService = require('../../src/modules/orders/invoice.service');
const {
  generateResellingInvoicePdf,
  generateInternalInvoicePdf,
  generatePackingSlipPdf,
} = require('../../src/modules/orders/pdf/invoicePdf');
const {
  serializeOrderForCustomer,
  serializeOrderForReseller,
  serializeOrderForStaff,
} = require('../../src/modules/reselling/resellingView');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PRODUCT_STATUS,
  BATCH_STATUS,
  PAYMENT_METHOD,
  INVOICE_TYPE,
  PERMISSIONS,
} = require('@younora/shared-constants');

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    callback(null, Buffer.from(data, 'binary'));
  });
}

function extractPdfText(pdfBuffer) {
  const raw = pdfBuffer.toString('utf8');
  const texts = [];
  for (const m of raw.matchAll(/\((.*?)\)\s*Tj/g)) {
    texts.push(m[1]);
  }
  for (const m of raw.matchAll(/\[(.*?)\]\s*TJ/g)) {
    const hexParts = [...m[1].matchAll(/<([0-9a-fA-F]+)>/g)].map((h) =>
      Buffer.from(h[1], 'hex').toString('utf8')
    );
    if (hexParts.length > 0) {
      texts.push(hexParts.join(''));
    }
    const strParts = [...m[1].matchAll(/\((.*?)\)/g)].map((s) => s[1]);
    if (strParts.length > 0) {
      texts.push(strParts.join(''));
    }
  }
  return texts.join(' ');
}

jest.setTimeout(60000);

describe('Phase R4: Invoices, Packing Slip, Shipping Payload & Privacy Matrix Leak Tests', () => {
  let superAdminToken;
  let sensitiveStaffToken;
  let restrictedStaffToken;
  let resellerCustomer;
  let resellerToken;
  let normalCustomerToken;
  let product;
  let variant;
  let onlineResellerOrder;
  let codResellerOrder;
  let normalOrder;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();

    // 1. Settings Setup
    const settings = await Settings.getSettings();
    settings.reselling.enabled = true;
    settings.reselling.invoiceMode = 'FINAL_PRICE';
    settings.reselling.senderNameEnabled = true;
    settings.reselling.holdDays = 10;
    settings.payments.onlineEnabled = true;
    settings.payments.codEnabled = true;
    settings.payments.codMinOrder = 1000;
    settings.payments.codFee = 0;
    settings.shipping.flatFee = 0;
    settings.shipping.freeShippingAbove = 0;
    await settings.save();

    const passwordHash = await bcrypt.hash('Secret@123', 10);

    // 2. Staff Roles
    const superAdmin = await AdminUser.create({
      name: 'Super Admin',
      email: 'admin@younora.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: [],
      isActive: true,
    });
    superAdminToken = jwt.sign(
      { sub: superAdmin._id.toString(), role: superAdmin.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    const sensitiveStaff = await AdminUser.create({
      name: 'Finance Manager',
      email: 'finance@younora.com',
      passwordHash,
      role: ROLES.MANAGER,
      permissions: [PERMISSIONS.ORDERS_READ, PERMISSIONS.RESELLERS_VIEW_SENSITIVE, PERMISSIONS.RESELLING_INVOICES_READ],
      isActive: true,
    });
    sensitiveStaffToken = jwt.sign(
      { sub: sensitiveStaff._id.toString(), role: sensitiveStaff.role, permissions: sensitiveStaff.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    const restrictedStaff = await AdminUser.create({
      name: 'Warehouse Dispatcher',
      email: 'dispatch@younora.com',
      passwordHash,
      role: ROLES.WAREHOUSE_STAFF,
      permissions: [PERMISSIONS.ORDERS_READ, PERMISSIONS.SHIPPING_MANAGE],
      isActive: true,
    });
    restrictedStaffToken = jwt.sign(
      { sub: restrictedStaff._id.toString(), role: restrictedStaff.role, permissions: restrictedStaff.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 3. Customers (Reseller & Normal)
    resellerCustomer = await Customer.create({
      name: 'Suman Reseller',
      email: 'suman@reseller.com',
      passwordHash,
      phone: '9876500011',
      resellerStatus: 'APPROVED',
      resellerCode: 'RSL-SEED-0044',
      senderName: 'Suman Boutique Collections',
      isVerified: true,
    });
    resellerToken = jwt.sign(
      { sub: resellerCustomer._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    const normalCustomer = await Customer.create({
      name: 'Direct Shopper',
      email: 'shopper@example.com',
      passwordHash,
      phone: '9876500022',
      isVerified: true,
    });
    normalCustomerToken = jwt.sign(
      { sub: normalCustomer._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // 4. Catalog & Batch
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({ name: 'Anarkalis', slug: 'anarkalis', audience: audience._id });
    const subcategory = await Subcategory.create({ name: 'Festive', slug: 'festive', category: category._id });

    product = await Product.create({
      name: 'Chanderi Gold Zari Anarkali Suit',
      slug: 'chanderi-gold-zari-anarkali-suit',
      description: 'Handcrafted Chanderi silk suit with intricate gold foil embroidery.',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      brand: 'Younora Atelier',
      status: PRODUCT_STATUS.ACTIVE,
      resellingEnabled: true,
      gstPercent: 12,
      colors: [{ name: 'Emerald Green', hex: '#50C878', images: [{ url: 'https://img.com/anarkali.jpg', publicId: 'a1' }] }],
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-ARK-EMERALD-L',
      color: { name: 'Emerald Green', hex: '#50C878' },
      size: 'L',
      mrp: 60000, // ₹600.00
      sellingPrice: 38000, // ₹380.00 wholesale
      costPrice: 18000, // ₹180.00 supplier cost (private)
      stock: 25,
      reservedStock: 0,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-BATCH-TOPSECRET-99',
      product: product._id,
      receivedOn: new Date('2026-11-01'),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          qtyReceived: 25,
          qtyAvailable: 25,
          qtyReserved: 0,
          qtySold: 0,
        },
      ],
    });

    // 5. Seed Online Reseller Order (Base = ₹380, Final = ₹500, Margin = ₹120)
    const onlineRes = await checkoutService.placeOrder({
      customer: resellerCustomer,
      body: {
        idempotencyKey: 'idem-leak-online-1',
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        paymentMethod: PAYMENT_METHOD.ONLINE,
        reseller: { enabled: true, finalPrice: 50000 },
        shippingAddress: {
          name: 'Pooja Verma',
          phone: '9811122299',
          line1: 'Flat 5B, Skyline Tower',
          city: 'New Delhi',
          state: 'Delhi',
          stateCode: '07',
          pincode: '110001',
          country: 'IN',
        },
      },
    });
    onlineResellerOrder = onlineRes.order;

    // 6. Seed COD Reseller Order (Base = ₹380, Final = ₹500, Margin = ₹120)
    const codRes = await checkoutService.placeOrder({
      customer: resellerCustomer,
      body: {
        idempotencyKey: 'idem-leak-cod-1',
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        paymentMethod: PAYMENT_METHOD.COD,
        reseller: { enabled: true, finalPrice: 50000 },
        shippingAddress: {
          name: 'Pooja Verma',
          phone: '9811122299',
          line1: 'Flat 5B, Skyline Tower',
          city: 'New Delhi',
          state: 'Delhi',
          stateCode: '07',
          pincode: '110001',
          country: 'IN',
        },
      },
    });
    codResellerOrder = codRes.order;

    // 7. Seed Normal Direct Customer Order (Base = ₹380)
    const normalRes = await checkoutService.placeOrder({
      customer: normalCustomer,
      body: {
        idempotencyKey: 'idem-leak-normal-1',
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        paymentMethod: PAYMENT_METHOD.ONLINE,
        shippingAddress: {
          name: 'Direct Shopper',
          phone: '9876500022',
          line1: 'House 12, Rose Colony',
          city: 'New Delhi',
          state: 'Delhi',
          stateCode: '07',
          pincode: '110001',
          country: 'IN',
        },
      },
    });
    normalOrder = normalRes.order;
  });

  describe('1. Dual Invoice Generation & Numbering Series', () => {
    it('generates both INTERNAL (INV/) and RESELLING (RINV/) invoices for reseller orders', async () => {
      const invoices = await Invoice.find({ order: codResellerOrder._id });
      expect(invoices.length).toBe(2);

      const internalInv = invoices.find((inv) => inv.type === INVOICE_TYPE.INTERNAL);
      const resellingInv = invoices.find((inv) => inv.type === INVOICE_TYPE.RESELLING);

      expect(internalInv).toBeDefined();
      expect(internalInv.number).toMatch(/^INV\/\d{4}\/\d{5}$/);
      expect(internalInv.totals.grandTotal).toBe(38000); // wholesale base

      expect(resellingInv).toBeDefined();
      expect(resellingInv.number).toMatch(/^RINV\/\d{4}\/\d{5}$/);
      expect(resellingInv.totals.grandTotal).toBe(50000); // final customer price
    });

    it('generates only standard INTERNAL invoice for normal non-reseller orders', async () => {
      const invoices = await invoiceService.generateInvoicesForOrder(normalOrder);
      expect(invoices.length).toBe(1);
      expect(invoices[0].type).toBe(INVOICE_TYPE.INTERNAL);
      expect(invoices[0].number).toMatch(/^INV\/\d{4}\/\d{5}$/);
      expect(invoices[0].totals.grandTotal).toBe(38000);

      const resellingInv = await Invoice.findOne({ order: normalOrder._id, type: INVOICE_TYPE.RESELLING });
      expect(resellingInv).toBeNull();
    });

    it('computes RESELLING invoice totals at finalPrice under FINAL_PRICE mode', async () => {
      const resellingInv = await Invoice.findOne({ order: codResellerOrder._id, type: INVOICE_TYPE.RESELLING });
      expect(resellingInv.totals.grandTotal).toBe(50000);
      // In 12% GST: taxable = 50000 / 1.12 = 44643, GST = 5357
      expect(resellingInv.totals.taxableAmount).toBe(44643);
      expect(resellingInv.totals.totalGst).toBe(5357);
      expect(resellingInv.totals.cgst + resellingInv.totals.sgst).toBe(5357);
    });

    it('computes RESELLING invoice totals at base selling price under BASE_PRICE mode', async () => {
      const settings = await Settings.getSettings();
      settings.reselling.invoiceMode = 'BASE_PRICE';
      await settings.save();

      // Clear existing invoices and regenerate
      await Invoice.deleteMany({ order: codResellerOrder._id });
      const invoices = await invoiceService.generateInvoicesForOrder(codResellerOrder);
      const resellingInv = invoices.find((inv) => inv.type === INVOICE_TYPE.RESELLING);

      expect(resellingInv.totals.grandTotal).toBe(38000);
      expect(resellingInv.totals.taxableAmount).toBe(codResellerOrder.pricing.taxableAmount);
    });
  });

  describe('2. PDF Content Leak Tests', () => {
    it('guarantees RESELLING invoice PDF contains zero batch numbers, margins, or base prices', async () => {
      const resellingInv = await Invoice.findOne({ order: codResellerOrder._id, type: INVOICE_TYPE.RESELLING });
      const settings = await Settings.getSettings();
      const pdfBuffer = await generateResellingInvoicePdf(codResellerOrder, resellingInv, settings);

      const text = extractPdfText(pdfBuffer);

      // Must contain final price (₹500.00 / INR 500.00)
      expect(text).toContain('500.00');
      // Must contain recipient name
      expect(text).toContain('Pooja Verma');

      // STRICT PRIVACY GUARANTEES: Forbidden leaks
      expect(text).not.toContain('TOPSECRET'); // Batch number
      expect(text).not.toContain('380.00'); // Wholesale base price
      expect(text).not.toContain('120.00'); // Reseller margin
      expect(text).not.toContain('180.00'); // Supplier cost price
      expect(text).not.toContain('suman@reseller.com'); // Reseller email
    });

    it('includes batch numbers and wholesale total in INTERNAL invoice PDF', async () => {
      const internalInv = await Invoice.findOne({ order: codResellerOrder._id, type: INVOICE_TYPE.INTERNAL });
      const settings = await Settings.getSettings();
      const pdfBuffer = await generateInternalInvoicePdf(codResellerOrder, internalInv, settings);

      const text = extractPdfText(pdfBuffer);

      // Must contain internal batch information and wholesale total
      expect(text).toContain('TOPSECRET');
      expect(text).toContain('380.00');
    });

    it('renders packing slip with COD collect amount (₹500) and zero reseller margin', async () => {
      const settings = await Settings.getSettings();
      const pdfBuffer = await generatePackingSlipPdf(codResellerOrder, settings);
      const text = extractPdfText(pdfBuffer);

      // COD to collect must be final customer price ₹500
      expect(text).toContain('COD TO COLLECT: INR 500.00');
      // Must have recipient
      expect(text).toContain('Pooja Verma');
      // Must NOT leak margin or supplier cost
      expect(text).not.toContain('120.00');
      expect(text).not.toContain('180.00');
    });

    it('renders packing slip for PREPAID reseller order with PREPAID label and no collection', async () => {
      const settings = await Settings.getSettings();
      const pdfBuffer = await generatePackingSlipPdf(onlineResellerOrder, settings);
      const text = extractPdfText(pdfBuffer);

      expect(text).toContain('PREPAID ORDER');
      expect(text).not.toContain('COD TO COLLECT');
    });
  });

  describe('3. Invoice Download RBAC & Endpoint Privacy Gate', () => {
    it('customer / reseller cannot download INTERNAL invoice for a reseller order (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${codResellerOrder.orderNo}/invoices/internal`)
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Access to internal operational invoices is restricted/i);
    });

    it('reseller can download RESELLING invoice for their reseller order (200 OK PDF)', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${codResellerOrder.orderNo}/invoices/reselling`)
        .set('Authorization', `Bearer ${resellerToken}`)
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      const text = extractPdfText(res.body);
      expect(text).toContain('500.00');
      expect(text).not.toContain('TOPSECRET');
    });

    it('staff WITHOUT resellers.view-sensitive cannot download INTERNAL invoice for reseller order (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${codResellerOrder.orderNo}/invoices/internal`)
        .set('Authorization', `Bearer ${restrictedStaffToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/requires resellers\.view-sensitive/i);
    });

    it('staff WITH resellers.view-sensitive can download INTERNAL invoice for reseller order (200 OK PDF)', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${codResellerOrder.orderNo}/invoices/internal`)
        .set('Authorization', `Bearer ${sensitiveStaffToken}`)
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
    });

    it('super admin can download all invoice types', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${codResellerOrder.orderNo}/invoices/internal`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
    });

    it('normal customer can download their standard internal invoice as their tax invoice', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${normalOrder.orderNo}/invoices/internal`)
        .set('Authorization', `Bearer ${normalCustomerToken}`)
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
    });
  });

  describe('4. Privacy Matrix Serializers (resellingView.js)', () => {
    it('serializeOrderForCustomer strips wholesale base, margins, batches, and reseller identity', () => {
      const customerView = serializeOrderForCustomer(codResellerOrder);

      expect(customerView.pricing.grandTotal).toBe(50000);
      expect(customerView.pricing.codCollectAmount).toBe(50000);
      expect(customerView.items[0].sellingPrice).toBe(50000);

      // Leaks must be undefined
      expect(customerView.reselling).toBeUndefined();
      expect(customerView.items[0].batchNo).toBeUndefined();
      expect(customerView.items[0].costPrice).toBeUndefined();
      expect(customerView.items[0].baseSellingPrice).toBeUndefined();
    });

    it('serializeOrderForReseller provides margin, wholesale, and final price but strips batch lineage', () => {
      const resellerView = serializeOrderForReseller(codResellerOrder);

      expect(resellerView.pricing.orderTotal).toBe(38000);
      expect(resellerView.pricing.finalPrice).toBe(50000);
      expect(resellerView.reselling.marginTotal).toBe(12000);
      expect(resellerView.reselling.marginStatus).toBe('PENDING');

      // Internal warehouse batches stripped
      expect(resellerView.items[0].batchNo).toBeUndefined();
      expect(resellerView.items[0].costPrice).toBeUndefined();
    });

    it('serializeOrderForStaff redacts margin and wholesale base when staff lacks resellers.view-sensitive', () => {
      const staffUser = { role: 'WAREHOUSE_STAFF', permissions: ['orders.read'] };
      const staffView = serializeOrderForStaff(codResellerOrder, staffUser);

      expect(staffView.reselling.marginTotal).toBeUndefined();
      expect(staffView.reselling.reseller).toBeUndefined();
      expect(staffView.pricing.payableNow).toBeUndefined();
      // Warehouse staff still sees batch numbers for picking
      expect(staffView.items[0].batchNo).toBe('YNR-2611-BATCH-TOPSECRET-99');
    });

    it('serializeOrderForStaff preserves margin and base total when staff has resellers.view-sensitive', () => {
      const staffUser = { role: 'MANAGER', permissions: ['orders.read', 'resellers.view-sensitive'] };
      const staffView = serializeOrderForStaff(codResellerOrder, staffUser);

      expect(staffView.reselling.marginTotal).toBe(12000);
      expect(staffView.reselling.baseAmount).toBe(38000);
      expect(staffView.items[0].batchNo).toBe('YNR-2611-BATCH-TOPSECRET-99');
    });
  });
});
