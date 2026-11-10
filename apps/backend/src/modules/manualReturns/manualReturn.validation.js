const { z } = require('zod');
const {
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
} = require('@younora/shared-constants');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const returnItemSchema = z.object({
  variantId: z.string().regex(objectIdRegex, 'Invalid variantId'),
  qty: z.number().int().min(1, 'Quantity must be at least 1'),
  condition: z.nativeEnum(CONDITION),
  reason: z.nativeEnum(RETURN_REASONS),
  reasonDetails: z.string().trim().max(500).optional(),
});

const createManualReturnSchema = z.object({
  orderId: z.string().regex(objectIdRegex, 'Invalid orderId'),
  items: z.array(returnItemSchema).min(1, 'At least one item must be returned'),
  refund: z
    .object({
      mode: z.nativeEnum(RETURN_REFUND_MODE),
      amount: z.number().int().min(0, 'Refund amount cannot be negative').optional(),
      reference: z.string().trim().max(100).optional(),
    })
    .refine(
      (data) => {
        if ((data.mode === RETURN_REFUND_MODE.UPI || data.mode === RETURN_REFUND_MODE.BANK) && !data.reference) {
          return false;
        }
        return true;
      },
      {
        message: 'Transaction reference is required for UPI or BANK refunds',
        path: ['reference'],
      }
    ),
  notes: z.string().trim().max(1000).optional(),
});

const listManualReturnsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  orderNo: z.string().trim().optional(),
  refundMode: z.nativeEnum(RETURN_REFUND_MODE).optional(),
  condition: z.nativeEnum(CONDITION).optional(),
});

module.exports = {
  createManualReturnSchema,
  listManualReturnsQuerySchema,
};

