const { z } = require('zod');
const {
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
} = require('@younora/shared-constants');

const returnConditionSchema = z.preprocess((val) => {
  if (val === 'NEW_UNOPENED' || val === 'LIKE_NEW') return CONDITION.RESELLABLE;
  if (val === 'DEFECTIVE') return CONDITION.DAMAGED;
  return val;
}, z.nativeEnum(CONDITION));

const returnReasonSchema = z.preprocess((val) => {
  if (val === 'SIZE_MISFIT') return RETURN_REASONS.WRONG_SIZE;
  if (val === 'COLOR_MISMATCH' || val === 'BUYER_REMORSE') return RETURN_REASONS.NOT_AS_DESCRIBED;
  if (val === 'TRANSIT_DAMAGE') return RETURN_REASONS.DAMAGED;
  return val;
}, z.nativeEnum(RETURN_REASONS));

const returnRefundModeSchema = z.preprocess((val) => {
  if (val === 'STORE_CREDIT' || val === 'CASH' || !val) return RETURN_REFUND_MODE.NONE;
  return val;
}, z.nativeEnum(RETURN_REFUND_MODE));

const returnItemSchema = z.object({
  variantId: z.string().trim().min(1, 'Variant ID or SKU is required'),
  sku: z.string().trim().optional(),
  qty: z.number().int().min(1, 'Quantity must be at least 1'),
  condition: returnConditionSchema,
  reason: returnReasonSchema,
  reasonDetails: z.string().trim().max(500).optional(),
  restock: z.boolean().optional().default(true),
});

const createManualReturnSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID or Order number is required'),
  orderNo: z.string().trim().optional(),
  items: z.array(returnItemSchema).min(1, 'At least one item must be returned'),
  restock: z.boolean().optional().default(true),
  refund: z
    .object({
      mode: returnRefundModeSchema,
      amount: z.number().int().min(0, 'Refund amount cannot be negative').optional(),
      reference: z.string().trim().max(100).optional(),
    })
    .refine(
      (data) => {
        if ((data.mode === RETURN_REFUND_MODE.UPI || data.mode === RETURN_REFUND_MODE.BANK) && (data.amount && data.amount > 0) && !data.reference) {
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
  callNotes: z.string().trim().max(1000).optional(),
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

