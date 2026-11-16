const { z } = require('zod');
const { PAYMENT_METHOD } = require('@younora/shared-constants');

const phoneValidation = z
  .string()
  .trim()
  .transform((val) => {
    let clean = val.replace(/\D/g, '');
    if (clean.length === 12 && clean.startsWith('91')) clean = clean.slice(2);
    if (clean.length === 11 && clean.startsWith('0')) clean = clean.slice(1);
    return clean;
  })
  .refine((val) => /^[6-9]\d{9}$/.test(val), {
    message: 'Please enter a valid 10-digit Indian phone number',
  });

const pincodeValidation = z
  .string()
  .trim()
  .transform((val) => val.replace(/\D/g, ''))
  .refine((val) => /^[1-9][0-9]{5}$/.test(val), {
    message: 'Please enter a valid 6-digit Indian PIN code',
  });

const addressSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  phone: phoneValidation,
  line1: z.string().min(1, 'Address line 1 is required').trim(),
  line2: z.string().trim().optional().default(''),
  landmark: z.string().trim().optional().default(''),
  city: z.string().min(1, 'City is required').trim(),
  state: z.string().min(1, 'State is required').trim(),
  stateCode: z.string().length(2, 'State code must be 2 digits (e.g. 07)').trim().default('07'),
  pincode: pincodeValidation,
  country: z.string().default('IN'),
});

const previewAddressSchema = z.object({
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  line1: z.string().trim().optional(),
  line2: z.string().trim().optional(),
  landmark: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  stateCode: z.string().trim().optional().default('07'),
  pincode: z.string().trim().optional(),
  country: z.string().trim().optional().default('IN'),
});

const guestInfoSchema = z.object({
  name: z.string().min(1, 'Guest name is required').trim(),
  email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
  phone: phoneValidation,
});

const previewGuestSchema = z.object({
  name: z.string().trim().optional(),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
});

const checkoutItemSchema = z.object({
  variantId: z.string().min(1, 'variantId is required'),
  qty: z.coerce.number().int().min(1).max(10).default(1),
});

const checkoutResellerSchema = z.object({
  enabled: z.boolean().default(false),
  finalPrice: z.coerce.number().int().positive().optional(),
});

const checkoutPreviewSchema = z.object({
  items: z.array(checkoutItemSchema).optional(),
  shippingAddress: previewAddressSchema.optional(),
  billingAddress: previewAddressSchema.optional(),
  couponCode: z.string().trim().optional().nullable(),
  shareToken: z.string().trim().optional().nullable(),
  reseller: checkoutResellerSchema.optional(),
  paymentMethod: z.nativeEnum(PAYMENT_METHOD).default(PAYMENT_METHOD.ONLINE),
  codAdvancePercent: z.coerce.number().min(0).max(100).optional().nullable(),
  guestToken: z.string().trim().optional().nullable(),
  guest: previewGuestSchema.optional(),
});

const checkoutPlaceSchema = z.object({
  idempotencyKey: z
    .string({ required_error: 'idempotencyKey is required' })
    .min(1, 'idempotencyKey cannot be empty')
    .trim(),
  items: z.array(checkoutItemSchema).optional(),
  shippingAddress: addressSchema,
  billingAddress: addressSchema.optional(),
  couponCode: z.string().trim().optional().nullable(),
  shareToken: z.string().trim().optional().nullable(),
  reseller: checkoutResellerSchema.optional(),
  paymentMethod: z.nativeEnum(PAYMENT_METHOD).default(PAYMENT_METHOD.ONLINE),
  codAdvancePercent: z.coerce.number().min(0).max(100).optional().nullable(),
  guestToken: z.string().trim().optional().nullable(),
  guest: guestInfoSchema.optional(),
});

const addPaymentSchema = z.object({
  amount: z.coerce.number().int().positive('Payment amount must be greater than 0'),
  mode: z.enum(['CASH', 'UPI', 'BANK', 'CARD', 'RAZORPAY']).default('CASH'),
  reference: z.string().trim().optional().default(''),
  note: z.string().trim().optional().default(''),
});

const updateShippingSchema = z.object({
  courier: z.string().min(1, 'Courier partner name is required').trim(),
  awb: z.string().min(1, 'AWB tracking number is required').trim(),
  trackingUrl: z.string().trim().optional().nullable(),
  shippedAt: z.coerce.date().optional(),
});

module.exports = {
  addressSchema,
  previewAddressSchema,
  guestInfoSchema,
  previewGuestSchema,
  checkoutPreviewSchema,
  checkoutPlaceSchema,
  addPaymentSchema,
  updateShippingSchema,
};

