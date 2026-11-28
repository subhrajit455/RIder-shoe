const { buildInvoiceViewModel } = require('@younora/shared-constants');
const {
  generateInternalInvoicePdf,
  generateResellingInvoicePdf,
} = require('../../src/modules/orders/pdf/invoicePdf');

describe('Phase 2: Unified Monochrome A4 Invoice ViewModel & PDF Generation', () => {
  const storeSettings = {
    store: {
      name: 'YOUNORA LUXURY ATELIER',
      gstin: '07AAAAA0000A1Z5',
      stateCode: '19',
      address: 'JL No - 41, Dag No - 2775, Chakla, North 24 Parganas, West Bengal - 743424',
      email: 'younoraecom@gmail.com',
    },
    tax: { pricesInclusiveOfTax: true },
    reselling: { senderNameEnabled: true },
  };

  const baseAddress = {
    name: 'Joydeb Maity',
    phone: '8565687788',
    line1: '12 Park Street',
    city: 'Kolkata',
    state: 'West Bengal',
    stateCode: '19',
    pincode: '700016',
  };

  const makeNormalOrder = (overrides = {}) => ({
    orderNo: 'YNR-2611-00026',
    createdAt: new Date('2026-11-27T10:00:00Z'),
    status: 'CONFIRMED',
    shippingAddress: baseAddress,
    billingAddress: baseAddress,
    items: [
      {
        name: 'Little Maharaja Brocade Kurta Set',
        size: '4Y',
        color: { name: 'Royal Ivory' },
        hsnCode: '6204',
        qty: 1,
        baseSellingPrice: 999900,
        sellingPrice: 999900,
        gstPercent: 12,
        lineTotal: 999900,
        batchNo: 'YN-BATCH-SECRET-01',
        costPerUnit: 450000,
      },
    ],
    pricing: {
      itemsTotal: 999900,
      taxableAmount: 892768,
      gstTotal: { cgst: 53566, sgst: 53566, igst: 0, total: 107132, isIntraState: true },
      shippingFee: 0,
      discount: 0,
      grandTotal: 999900,
    },
    payment: { method: 'ONLINE', status: 'PAID', razorpayPaymentId: 'pay_test_12345' },
    paidAmount: 999900,
    dueAmount: 0,
    ...overrides,
  });

  it('1. Normal prepaid order: TAX view-model & PDF match reference structure and amounts', async () => {
    const order = makeNormalOrder();
    const vm = buildInvoiceViewModel({ order, type: 'TAX', storeSettings });

    expect(vm.title).toBe('TAX INVOICE');
    expect(vm.totals.grandTotalPaise).toBe(999900);
    expect(vm.totals.taxablePaise).toBe(892768);
    expect(vm.totals.cgstPaise).toBe(53566);
    expect(vm.totals.sgstPaise).toBe(53566);
    expect(vm.payment.paidPaise).toBe(999900);
    expect(vm.payment.duePaise).toBe(0);
    expect(vm.payment.gatewayRef).toBe('pay_test_12345');

    const pdf = await generateInternalInvoicePdf(order, null, storeSettings);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1500);
  });

  it('2. Normal COD order: shows unpaid balanceDue and N/A when payment ref missing', async () => {
    const order = makeNormalOrder({
      payment: { method: 'COD', status: 'COD_PENDING' },
      paidAmount: 0,
      dueAmount: 999900,
    });
    const vm = buildInvoiceViewModel({ order, type: 'TAX', storeSettings });

    expect(vm.payment.method).toBe('COD');
    expect(vm.payment.methodLabel).toBe('Cash on Delivery (COD)');
    expect(vm.payment.status).toBe('COD_PENDING');
    expect(vm.payment.gatewayRef).toBeNull();
    expect(vm.payment.paidPaise).toBe(0);
    expect(vm.payment.duePaise).toBe(999900);

    const pdf = await generateInternalInvoicePdf(order, null, storeSettings);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('3. Reseller prepaid order: RESELLING uses finalPrice and hides wholesale/margin/batch, while INTERNAL uses wholesale', async () => {
    const order = makeNormalOrder({
      orderNo: 'YNR-2611-00059',
      items: [
        {
          name: 'Royal Silk Saree',
          size: 'M',
          color: { name: 'Crimson' },
          hsnCode: '5007',
          qty: 1,
          baseSellingPrice: 8899700,
          sellingPrice: 8899700,
          resalePrice: 8999700,
          marginPerUnit: 100000,
          gstPercent: 12,
          lineTotal: 8899700,
          batchNo: 'SECRET-BATCH-59',
        },
      ],
      pricing: {
        itemsTotal: 8899700,
        taxableAmount: 7946161,
        gstTotal: { cgst: 476769, sgst: 476770, igst: 0, total: 953539, isIntraState: true },
        shippingFee: 0,
        grandTotal: 8899700,
        finalPrice: 8999700,
      },
      reselling: {
        isResellerOrder: true,
        senderName: 'Ananya Silk Atelier',
        baseAmount: 8899700,
        marginTotal: 100000,
        buyerAmount: 8999700,
      },
      paidAmount: 8999700,
    });

    const buyerVm = buildInvoiceViewModel({ order, type: 'RESELLING', storeSettings, isReseller: true });
    expect(buyerVm.title).toBe('RETAIL INVOICE');
    expect(buyerVm.store.name).toBe('Ananya Silk Atelier');
    expect(buyerVm.totals.grandTotalPaise).toBe(8999700);
    expect(buyerVm.items[0].amountPaise).toBe(8999700);
    expect(JSON.stringify(buyerVm)).not.toContain('SECRET-BATCH-59');
    expect(JSON.stringify(buyerVm)).not.toContain('8899700');

    const internalVm = buildInvoiceViewModel({ order, type: 'INTERNAL', storeSettings, isReseller: true });
    expect(internalVm.title).toBe('INTERNAL INVOICE');
    expect(internalVm.totals.grandTotalPaise).toBe(8899700);

    const [buyerPdf, internalPdf] = await Promise.all([
      generateResellingInvoicePdf(order, null, storeSettings),
      generateInternalInvoicePdf(order, null, storeSettings),
    ]);
    expect(buyerPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(internalPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('4. Reseller COD order with 20% advance tracks paidPaise and duePaise against finalPrice', () => {
    const order = makeNormalOrder({
      pricing: {
        itemsTotal: 299900,
        taxableAmount: 267768,
        gstTotal: { cgst: 16066, sgst: 16066, igst: 0, total: 32132, isIntraState: true },
        grandTotal: 299900,
        finalPrice: 399900,
      },
      items: [
        {
          name: 'Seed Saree',
          size: 'M',
          qty: 1,
          baseSellingPrice: 299900,
          resalePrice: 399900,
          gstPercent: 12,
          lineTotal: 299900,
        },
      ],
      reselling: { isResellerOrder: true, buyerAmount: 399900, marginTotal: 100000 },
      payment: { method: 'COD', status: 'PARTIALLY_PAID' },
      paidAmount: 79980,
      dueAmount: 319920,
    });

    const vm = buildInvoiceViewModel({ order, type: 'RESELLING', storeSettings, isReseller: true });
    expect(vm.totals.grandTotalPaise).toBe(399900);
    expect(vm.payment.paidPaise).toBe(79980);
    expect(vm.payment.duePaise).toBe(319920);
  });

  it('5 & 6. Handles GST-inclusive vs GST-exclusive pricing without double counting', () => {
    const order = makeNormalOrder();
    const inclVm = buildInvoiceViewModel({
      order,
      type: 'TAX',
      storeSettings: { ...storeSettings, tax: { pricesInclusiveOfTax: true } },
    });
    expect(inclVm.items[0].ratePaise).toBe(892768);
    expect(inclVm.totals.taxablePaise + inclVm.totals.cgstPaise + inclVm.totals.sgstPaise).toBe(999900);

    const exclVm = buildInvoiceViewModel({
      order,
      type: 'TAX',
      storeSettings: { ...storeSettings, tax: { pricesInclusiveOfTax: false } },
    });
    expect(exclVm.items[0].ratePaise).toBe(999900);
  });

  it('7 & 8. Multi-product & multi-page (18 items) invoice generates multi-page PDF cleanly', async () => {
    const manyItems = Array.from({ length: 18 }, (_, i) => ({
      name: `Couture Silk Ensemble #${i + 1}`,
      size: 'M',
      color: { name: 'Ivory' },
      hsnCode: '6204',
      qty: 1,
      baseSellingPrice: 500000,
      sellingPrice: 500000,
      gstPercent: 12,
      lineTotal: 500000,
    }));
    const order = makeNormalOrder({
      items: manyItems,
      shippingAddress: { ...baseAddress, state: 'Maharashtra', stateCode: '27' },
      pricing: {
        itemsTotal: 9000000,
        taxableAmount: 8035714,
        gstTotal: { cgst: 0, sgst: 0, igst: 964286, total: 964286, isIntraState: false },
        grandTotal: 9000000,
      },
      paidAmount: 9000000,
    });

    const vm = buildInvoiceViewModel({ order, type: 'TAX', storeSettings });
    expect(vm.totals.isIntraState).toBe(false);
    expect(vm.totals.igstPaise).toBe(964286);

    const pdf = await generateInternalInvoicePdf(order, null, storeSettings);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    // Verify PDF contains multiple Page objects
    const pdfStr = pdf.toString('latin1');
    const pageMatches = pdfStr.match(/\/Type \/Page\b/g) || [];
    expect(pageMatches.length).toBeGreaterThanOrEqual(2);
  });
});
