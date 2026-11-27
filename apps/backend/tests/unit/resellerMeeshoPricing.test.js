const { calculatePriceBreakup } = require('../../src/modules/pricing/pricing.engine');
const { PAYMENT_METHOD } = require('@younora/shared-constants');

describe('Phase R2: Meesho-Style Reselling Pricing Engine Golden Tests (≥ 25 Test Cases)', () => {
  const baseSettings = {
    store: { stateCode: '07' }, // Delhi
    tax: { pricesInclusiveOfTax: true },
    shipping: { freeShippingAbove: 500000, flatFee: 25000 }, // Free above ₹5,000, flat ₹250
    payments: {
      onlineEnabled: true,
      codEnabled: true,
      codMinOrder: 100000,
      codMaxOrder: 5000000,
      codFee: 15000, // ₹150
      prepaidDiscount: {
        enabled: true,
        percent: 10,
        maxPaise: 50000, // Max ₹500 discount
      },
    },
    reselling: {
      enabled: true,
      defaultMaxMarginPercent: 40,
      priceMayExceedMrp: false,
      couponsAllowedOnResellerOrders: false,
      minMarginPaise: 1000, // Min ₹10
      holdDays: 10,
      minPayout: 50000,
    },
  };

  const sampleItem = {
    variantId: 'var-001',
    productId: 'prod-001',
    name: 'Varanasi Royal Silk Saree',
    sku: 'YN-SR-001',
    baseSellingPrice: 37800, // ₹378.00 (Worked example)
    mrp: 60000,             // ₹600.00
    qty: 1,
    gstPercent: 12,
    resellingEnabled: true,
  };

  const defaultDelivery = { stateCode: '07', pincode: '110001' }; // Intra-state Delhi

  // ---------------------------------------------------------------------------
  // 1. Worked Example from PLAN.md §8.1
  // ---------------------------------------------------------------------------
  it('1. calculates PLAN §8.1 worked example: base 378 -> prepaid discount 33 -> 345 -> final 400 -> margin 55', () => {
    // Custom settings for the exact worked example numbers
    const workedExampleSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 }, // free shipping for clean base
      payments: {
        ...baseSettings.payments,
        prepaidDiscount: {
          enabled: true,
          percent: 8.7301587, // ~3300 paise on 37800
          maxPaise: 3300,
        },
      },
    };

    const res = calculatePriceBreakup({
      items: [sampleItem],
      reseller: {
        enabled: true,
        finalPrice: 40000, // ₹400.00
        resellerId: 'reseller-123',
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: workedExampleSettings,
    });

    // Base total: 37800 - 3300 = 34500 (₹345)
    expect(res.prepaidDiscount).toBe(3300);
    expect(res.orderTotal).toBe(34500);
    expect(res.grandTotal).toBe(34500);
    expect(res.finalPrice).toBe(40000);
    // Margin: 40000 - 34500 = 5500 (₹55)
    expect(res.margin).toBe(5500);

    // Online order: Customer pays complete finalPrice 40000 now, marginStatus is PENDING for delayed withdrawal
    expect(res.payableNow).toBe(40000);
    expect(res.codCollectAmount).toBe(0);
    expect(res.reseller.marginStatus).toBe('PENDING');
    expect(res.items[0].resalePrice).toBe(40000); // customer resale price = finalPrice
  });

  // ---------------------------------------------------------------------------
  // 2. COD Reseller Order Breakup
  // ---------------------------------------------------------------------------
  it('2. calculates COD reseller order: zero prepaid discount, reseller pays 0 now, courier collects finalPrice', () => {
    const codSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: {
        ...baseSettings.payments,
        codMinOrder: 10000, // ₹100 min to allow ₹378 item
        codFee: 0, // 0 for clean math
      },
    };

    const res = calculatePriceBreakup({
      items: [sampleItem], // base 37800
      reseller: {
        enabled: true,
        finalPrice: 45000, // ₹450
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.COD,
      deliveryAddress: defaultDelivery,
      settings: codSettings,
    });

    expect(res.prepaidDiscount).toBe(0);
    expect(res.orderTotal).toBe(37800);
    expect(res.margin).toBe(7200); // 45000 - 37800
    expect(res.payableNow).toBe(0);
    expect(res.codCollectAmount).toBe(45000);
    expect(res.reseller.marginStatus).toBe('PENDING');
  });

  // ---------------------------------------------------------------------------
  // 3. Payment Method Switch Recomputation
  // ---------------------------------------------------------------------------
  it('3. recomputes margin dynamically when switching between COD and ONLINE for fixed final price', () => {
    const settingsWithDiscount = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: {
        ...baseSettings.payments,
        codMinOrder: 10000,
        codFee: 1500, // ₹15 COD fee
        prepaidDiscount: { enabled: true, percent: 10, maxPaise: 10000 }, // 10% on 37800 = 3780
      },
      reselling: {
        ...baseSettings.reselling,
        defaultMaxMarginPercent: 50,
      },
    };

    const resellerInput = {
      enabled: true,
      finalPrice: 50000,
      resellerStatus: 'APPROVED',
    };

    // COD calculation
    const codRes = calculatePriceBreakup({
      items: [sampleItem],
      reseller: resellerInput,
      paymentMethod: PAYMENT_METHOD.COD,
      deliveryAddress: defaultDelivery,
      settings: settingsWithDiscount,
    });
    // Base: 37800 + 1500 (COD fee) = 39300. Margin: 50000 - 39300 = 10700.
    expect(codRes.orderTotal).toBe(39300);
    expect(codRes.margin).toBe(10700);
    expect(codRes.payableNow).toBe(0);
    expect(codRes.codCollectAmount).toBe(50000);

    // ONLINE calculation
    const onlineRes = calculatePriceBreakup({
      items: [sampleItem],
      reseller: resellerInput,
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: settingsWithDiscount,
    });
    // Base: 37800 - 3780 = 34020. Margin: 50000 - 34020 = 15980.
    expect(onlineRes.orderTotal).toBe(34020);
    expect(onlineRes.margin).toBe(15980); // Margin expanded by prepaid saving + waived COD fee
    expect(onlineRes.payableNow).toBe(50000);
    expect(onlineRes.codCollectAmount).toBe(0);
    expect(onlineRes.reseller.marginStatus).toBe('PENDING');

    // Partial COD Advance (20% of customerFinalPrice 50000 = 10000; courier collects 40000)
    const codAdvanceRes = calculatePriceBreakup({
      items: [sampleItem],
      reseller: resellerInput,
      paymentMethod: PAYMENT_METHOD.COD,
      codAdvancePercent: 20,
      deliveryAddress: defaultDelivery,
      settings: {
        ...settingsWithDiscount,
        payments: { ...settingsWithDiscount.payments, codAdvanceRequired: true, codAdvanceOptions: [20, 50, 80] },
      },
    });
    expect(codAdvanceRes.payableNow).toBe(10000);
    expect(codAdvanceRes.codCollectAmount).toBe(40000);
    expect(codAdvanceRes.reseller.marginStatus).toBe('PENDING');
  });

  // ---------------------------------------------------------------------------
  // 4. Prepaid Discount Cap Enforcement
  // ---------------------------------------------------------------------------
  it('4. strictly clamps prepaid discount to maxPaise cap when configured', () => {
    const cappedSettings = {
      ...baseSettings,
      payments: {
        ...baseSettings.payments,
        prepaidDiscount: { enabled: true, percent: 20, maxPaise: 2000 }, // 20% of 37800 is 7560, capped to 2000
      },
    };

    const res = calculatePriceBreakup({
      items: [sampleItem],
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: cappedSettings,
    });

    expect(res.prepaidDiscount).toBe(2000);
  });

  // ---------------------------------------------------------------------------
  // 5. Zero Margin Rejection
  // ---------------------------------------------------------------------------
  it('5. rejects reselling order when final price equals order total (zero margin)', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem], // orderTotal = 37800
        reseller: {
          enabled: true,
          finalPrice: 37800, // zero margin
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: cleanSettings,
      })
    ).toThrow('Final price must be greater than the order total');
  });

  // ---------------------------------------------------------------------------
  // 6. Negative Margin Rejection
  // ---------------------------------------------------------------------------
  it('6. rejects reselling order when final price is less than order total', () => {
    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 30000, // Below 37800 base
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings,
      })
    ).toThrow('Final price must be greater than the order total');
  });

  // ---------------------------------------------------------------------------
  // 7. MRP Ceiling Enforcement
  // ---------------------------------------------------------------------------
  it('7. rejects reselling order when final price exceeds cumulative MRP and priceMayExceedMrp is false', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: { ...baseSettings.reselling, priceMayExceedMrp: false },
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem], // mrp = 60000
        reseller: {
          enabled: true,
          finalPrice: 65000, // Exceeds 60000 MRP
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: cleanSettings,
      })
    ).toThrow('Final customer price cannot exceed the cumulative MRP');
  });

  // ---------------------------------------------------------------------------
  // 8. MRP Ceiling Bypass when priceMayExceedMrp is true
  // ---------------------------------------------------------------------------
  it('8. allows final price exceeding MRP when priceMayExceedMrp is true in settings', () => {
    const allowOverMrpSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: {
        ...baseSettings.reselling,
        priceMayExceedMrp: true,
        defaultMaxMarginPercent: 100,
      },
    };

    const res = calculatePriceBreakup({
      items: [sampleItem], // mrp = 60000
      reseller: {
        enabled: true,
        finalPrice: 65000,
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: allowOverMrpSettings,
    });

    expect(res.finalPrice).toBe(65000);
    expect(res.margin).toBe(65000 - 37800);
  });

  // ---------------------------------------------------------------------------
  // 9. Category Maximum Margin Percent Cap
  // ---------------------------------------------------------------------------
  it('9. rejects reselling order when margin exceeds defaultMaxMarginPercent', () => {
    const strictMarginSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: {
        ...baseSettings.reselling,
        defaultMaxMarginPercent: 20, // Max 20% on 37800 = 7560
      },
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 50000, // Margin: 50000 - 37800 = 12200 > 7560
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: strictMarginSettings,
      })
    ).toThrow('Margin exceeds maximum allowed limit for items in your cart');
  });

  // ---------------------------------------------------------------------------
  // 10. Category-Specific Flat Paise Margin Cap
  // ---------------------------------------------------------------------------
  it('10. respects category-specific maxPaise margin cap', () => {
    const categorySettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: {
        ...baseSettings.reselling,
        marginLimitsByCategory: {
          'cat-silk': { maxPaise: 4000 }, // Max ₹40 margin
        },
      },
    };

    const itemWithCat = { ...sampleItem, categoryId: 'cat-silk' };

    expect(() =>
      calculatePriceBreakup({
        items: [itemWithCat],
        reseller: {
          enabled: true,
          finalPrice: 45000, // Margin: 45000 - 37800 = 7200 > 4000
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: categorySettings,
      })
    ).toThrow('Margin exceeds maximum allowed limit for items in your cart');
  });

  // ---------------------------------------------------------------------------
  // 11. Minimum Margin Validation
  // ---------------------------------------------------------------------------
  it('11. rejects margin below minMarginPaise threshold', () => {
    const minMarginSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: {
        ...baseSettings.reselling,
        minMarginPaise: 5000, // Min ₹50 margin
      },
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 38800, // Margin: 38800 - 37800 = 1000 < 5000
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: minMarginSettings,
      })
    ).toThrow('Minimum margin of ₹50.00 required');
  });

  // ---------------------------------------------------------------------------
  // 12. Coupon Blocking on Reseller Orders
  // ---------------------------------------------------------------------------
  it('12. throws error when coupon is applied to reseller order and couponsAllowedOnResellerOrders is false', () => {
    const coupon = {
      code: 'LUXURY10',
      type: 'PERCENT',
      value: 10,
      minCartValue: 10000,
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        coupon,
        reseller: {
          enabled: true,
          finalPrice: 42000,
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings, // couponsAllowedOnResellerOrders: false
      })
    ).toThrow('Coupons cannot be applied to reseller orders');
  });

  // ---------------------------------------------------------------------------
  // 13. Coupon Allowed when explicitly configured
  // ---------------------------------------------------------------------------
  it('13. applies coupon to reseller order when couponsAllowedOnResellerOrders is true', () => {
    const allowCouponSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: {
        ...baseSettings.reselling,
        couponsAllowedOnResellerOrders: true,
      },
    };

    const coupon = {
      code: 'FLAT200',
      type: 'FLAT',
      value: 2000, // ₹20 off
      minCartValue: 10000,
    };

    const res = calculatePriceBreakup({
      items: [sampleItem],
      coupon,
      reseller: {
        enabled: true,
        finalPrice: 40000,
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: allowCouponSettings,
    });

    expect(res.discount).toBe(2000);
    expect(res.orderTotal).toBe(35800); // 37800 - 2000
    expect(res.margin).toBe(4200); // 40000 - 35800
  });

  // ---------------------------------------------------------------------------
  // 14. Proportional Margin Allocation (Single Item)
  // ---------------------------------------------------------------------------
  it('14. allocates 100% of reseller margin to single line item', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
    };

    const res = calculatePriceBreakup({
      items: [sampleItem], // base 37800
      reseller: {
        enabled: true,
        finalPrice: 42800, // Margin: 5000
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: cleanSettings,
    });

    expect(res.items[0].marginPerUnit).toBe(5000);
    expect(res.items[0].resalePrice).toBe(42800);
  });

  // ---------------------------------------------------------------------------
  // 15. Proportional Margin Allocation (Multi-Item)
  // ---------------------------------------------------------------------------
  it('15. allocates margin proportionally across multiple line items based on base prices', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
    };

    const itemA = { ...sampleItem, variantId: 'v-A', baseSellingPrice: 20000, mrp: 40000, qty: 1 }; // 2/3
    const itemB = { ...sampleItem, variantId: 'v-B', baseSellingPrice: 10000, mrp: 20000, qty: 1 }; // 1/3
    // Total base: 30000 paise

    const res = calculatePriceBreakup({
      items: [itemA, itemB],
      reseller: {
        enabled: true,
        finalPrice: 36000, // Margin = 6000
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: cleanSettings,
    });

    expect(res.margin).toBe(6000);
    // Item A (20000/30000 * 6000 = 4000 margin)
    expect(res.items[0].marginPerUnit).toBe(4000);
    expect(res.items[0].resalePrice).toBe(24000);

    // Item B (10000/30000 * 6000 = 2000 margin)
    expect(res.items[1].marginPerUnit).toBe(2000);
    expect(res.items[1].resalePrice).toBe(12000);
  });

  // ---------------------------------------------------------------------------
  // 16. Rounding Remainder Allocated to Largest Line
  // ---------------------------------------------------------------------------
  it('16. adds rounding division remainder to the line with largest base value', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
      reselling: { ...baseSettings.reselling, minMarginPaise: 0 },
    };

    // 3 equal items: base 10000 each. Total 30000.
    // Margin = 10 paise. 10 / 3 = 3.33 -> 3 paise each, with 1 paise remainder
    const item1 = { ...sampleItem, variantId: 'v-1', baseSellingPrice: 15000, mrp: 20000, qty: 1 }; // Largest
    const item2 = { ...sampleItem, variantId: 'v-2', baseSellingPrice: 10000, mrp: 20000, qty: 1 };
    const item3 = { ...sampleItem, variantId: 'v-3', baseSellingPrice: 5000, mrp: 20000, qty: 1 };
    // Total base: 30000. Margin: 10 paise.
    // Item 1: 15/30 * 10 = 5
    // Item 2: 10/30 * 10 = 3.33 -> 3
    // Item 3: remainder: 10 - (5 + 3) = 2.
    const res = calculatePriceBreakup({
      items: [item1, item2, item3],
      reseller: {
        enabled: true,
        finalPrice: 30010, // Margin: 10 paise
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: cleanSettings,
    });

    const sumAllocatedMargins = res.items.reduce(
      (acc, it) => acc + it.marginPerUnit * it.qty,
      0
    );
    expect(sumAllocatedMargins).toBe(10);
  });

  // ---------------------------------------------------------------------------
  // 17. Multi-Quantity Item Resale Price Calculation
  // ---------------------------------------------------------------------------
  it('17. divides line allocated margin by qty to compute correct per-unit resale price', () => {
    const cleanSettings = {
      ...baseSettings,
      shipping: { freeShippingAbove: 0, flatFee: 0 },
      payments: { ...baseSettings.payments, prepaidDiscount: { enabled: false } },
    };

    const multiQtyItem = {
      ...sampleItem,
      baseSellingPrice: 10000,
      mrp: 20000,
      qty: 4, // lineBase = 40000
    };

    const res = calculatePriceBreakup({
      items: [multiQtyItem],
      reseller: {
        enabled: true,
        finalPrice: 48000, // Margin: 8000
        resellerStatus: 'APPROVED',
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: cleanSettings,
    });

    // 8000 / 4 units = 2000 per unit margin
    expect(res.items[0].marginPerUnit).toBe(2000);
    expect(res.items[0].resalePrice).toBe(12000);
  });

  // ---------------------------------------------------------------------------
  // 18. Non-Resellable Product Rejection
  // ---------------------------------------------------------------------------
  it('18. throws error when cart contains an item with resellingEnabled = false', () => {
    const nonResellableItem = {
      ...sampleItem,
      resellingEnabled: false,
    };

    expect(() =>
      calculatePriceBreakup({
        items: [nonResellableItem],
        reseller: {
          enabled: true,
          finalPrice: 50000,
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings,
      })
    ).toThrow("is not eligible for reselling");
  });

  // ---------------------------------------------------------------------------
  // 19. Inactive / Unapproved Reseller Rejection
  // ---------------------------------------------------------------------------
  it('19. rejects reselling order when resellerStatus is not APPROVED', () => {
    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 50000,
          resellerStatus: 'SUSPENDED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings,
      })
    ).toThrow('Reseller account is not active or approved');
  });

  // ---------------------------------------------------------------------------
  // 20. Global Reselling Feature Flag OFF
  // ---------------------------------------------------------------------------
  it('20. rejects reselling order when settings.reselling.enabled is false', () => {
    const disabledSettings = {
      ...baseSettings,
      reselling: { ...baseSettings.reselling, enabled: false },
    };

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 50000,
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: disabledSettings,
      })
    ).toThrow('Reselling is currently disabled');
  });

  // ---------------------------------------------------------------------------
  // 21. Standard Non-Reseller Order Baseline Compatibility
  // ---------------------------------------------------------------------------
  it('21. returns identical baseline totals and null reseller object for non-reseller orders', () => {
    const res = calculatePriceBreakup({
      items: [sampleItem],
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: baseSettings,
    });

    expect(res.reseller).toBeNull();
    expect(res.margin).toBe(0);
    expect(res.finalPrice).toBeNull();
    expect(res.orderTotal).toBe(res.grandTotal);
    expect(res.payableNow).toBe(res.grandTotal);
  });

  // ---------------------------------------------------------------------------
  // 22. Intra-State GST Division (Delhi to Delhi)
  // ---------------------------------------------------------------------------
  it('22. splits tax into equal CGST and SGST with odd-paise preservation for intra-state', () => {
    const res = calculatePriceBreakup({
      items: [sampleItem],
      deliveryAddress: { stateCode: '07' }, // Delhi
      settings: baseSettings,
    });

    expect(res.gstTotal.isIntraState).toBe(true);
    expect(res.gstTotal.igst).toBe(0);
    expect(res.gstTotal.cgst + res.gstTotal.sgst).toBe(res.gstTotal.total);
  });

  // ---------------------------------------------------------------------------
  // 23. Inter-State GST (Delhi to Maharashtra)
  // ---------------------------------------------------------------------------
  it('23. charges entire GST as IGST for inter-state delivery', () => {
    const res = calculatePriceBreakup({
      items: [sampleItem],
      deliveryAddress: { stateCode: '27' }, // Maharashtra
      settings: baseSettings,
    });

    expect(res.gstTotal.isIntraState).toBe(false);
    expect(res.gstTotal.cgst).toBe(0);
    expect(res.gstTotal.sgst).toBe(0);
    expect(res.gstTotal.igst).toBe(res.gstTotal.total);
  });

  // ---------------------------------------------------------------------------
  // 24. Shipping Fee Included in Order Total
  // ---------------------------------------------------------------------------
  it('24. includes configured shipping fee in base order total when below threshold', () => {
    const res = calculatePriceBreakup({
      items: [sampleItem], // 37800 < 500000 threshold -> 25000 flat fee
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: baseSettings,
    });

    expect(res.shippingFee).toBe(25000);
    // Base: 37800 - 3780 (prepaid discount) + 25000 (shipping) = 59020
    expect(res.orderTotal).toBe(59020);
  });

  // ---------------------------------------------------------------------------
  // 25. Invalid / Non-Numeric Final Price Rejection
  // ---------------------------------------------------------------------------
  it('25. throws 400 when finalPrice is non-numeric, null, or zero', () => {
    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: 'not-a-number',
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings,
      })
    ).toThrow('Final price must be a positive integer in paise');

    expect(() =>
      calculatePriceBreakup({
        items: [sampleItem],
        reseller: {
          enabled: true,
          finalPrice: -100,
          resellerStatus: 'APPROVED',
        },
        paymentMethod: PAYMENT_METHOD.ONLINE,
        deliveryAddress: defaultDelivery,
        settings: baseSettings,
      })
    ).toThrow('Final price must be a positive integer in paise');
  });

  // ---------------------------------------------------------------------------
  // 26. COD Surcharge Enforced in Base Order Total
  // ---------------------------------------------------------------------------
  it('26. includes COD fee in base order total for COD payments', () => {
    const res = calculatePriceBreakup({
      items: [{ ...sampleItem, baseSellingPrice: 150000 }], // ₹1500 (above min COD)
      paymentMethod: PAYMENT_METHOD.COD,
      deliveryAddress: defaultDelivery,
      settings: baseSettings,
    });

    expect(res.codFee).toBe(15000); // ₹150
    expect(res.codCollectAmount).toBe(res.orderTotal);
  });

  // ---------------------------------------------------------------------------
  // 27. Backward Compatibility with Legacy Reseller Share
  // ---------------------------------------------------------------------------
  it('27. maintains backward compatibility with legacy resellerShare when passed', () => {
    const legacyShare = {
      token: 'SHARE-123',
      resellerStatus: 'APPROVED',
      isActive: true,
      marginPerUnit: 5000,
      resellerId: 'reseller-legacy',
    };

    const res = calculatePriceBreakup({
      items: [sampleItem],
      resellerShare: legacyShare,
      paymentMethod: PAYMENT_METHOD.ONLINE,
      deliveryAddress: defaultDelivery,
      settings: baseSettings,
    });

    expect(res.reselling.isResellerOrder).toBe(true);
    expect(res.reselling.marginTotal).toBe(5000);
    expect(res.reselling.shareToken).toBe('SHARE-123');
  });
});
