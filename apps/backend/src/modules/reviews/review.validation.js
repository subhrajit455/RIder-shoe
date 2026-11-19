const { z } = require('zod');
const {
  FIT_FEEDBACK,
  REVIEW_STATUS,
} = require('@younora/shared-constants');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const photoSchema = z.object({
  url: z.string().url('Photo must be a valid URL'),
  publicId: z.string().trim().optional().nullable(),
});

const createReviewSchema = z.object({
  productId: z.string().regex(objectIdRegex, 'Invalid productId'),
  orderId: z.string().regex(objectIdRegex, 'Invalid orderId'),
  variantId: z.string().regex(objectIdRegex, 'Invalid variantId').optional(),
  rating: z.number().int().min(1, 'Rating must be at least 1').max(5, 'Rating cannot exceed 5'),
  title: z.string().trim().max(100, 'Title cannot exceed 100 characters').optional(),
  comment: z
    .string()
    .trim()
    .min(3, 'Comment must be at least 3 characters')
    .max(2000, 'Comment cannot exceed 2000 characters'),
  photos: z.array(photoSchema).optional().default([]), // Photos dropped in S6; accepted additively but stripped
  fitFeedback: z.nativeEnum(FIT_FEEDBACK).optional().default(FIT_FEEDBACK.TRUE_TO_SIZE),
});

const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: z.string().trim().max(100).optional(),
  comment: z.string().trim().min(3).max(2000).optional(),
  photos: z.array(photoSchema).optional().default([]),
  fitFeedback: z.nativeEnum(FIT_FEEDBACK).optional(),
});

const updateReviewStatusSchema = z.object({
  status: z.preprocess(
    (val) => (val === 'APPROVED' ? REVIEW_STATUS.VISIBLE : val === 'REJECTED' ? REVIEW_STATUS.HIDDEN : val),
    z.nativeEnum(REVIEW_STATUS)
  ),
  hiddenReason: z.string().trim().max(500).optional(),
});

const adminReplySchema = z
  .object({
    text: z.string().trim().min(2, 'Reply text must be at least 2 characters').max(1000).optional(),
    reply: z.string().trim().min(2, 'Reply text must be at least 2 characters').max(1000).optional(),
  })
  .refine((data) => Boolean(data.text || data.reply), {
    message: 'Reply text must be at least 2 characters',
    path: ['text'],
  })
  .transform((data) => ({
    text: data.text || data.reply,
  }));

const bulkReviewStatusSchema = z.object({
  reviewIds: z
    .array(z.string().regex(objectIdRegex, 'Invalid reviewId in reviewIds array'))
    .min(1, 'At least one reviewId required'),
  status: z.preprocess(
    (val) => (val === 'APPROVED' ? REVIEW_STATUS.VISIBLE : val === 'REJECTED' ? REVIEW_STATUS.HIDDEN : val),
    z.nativeEnum(REVIEW_STATUS)
  ),
  hiddenReason: z.string().trim().max(500).optional(),
});

const listStoreReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(['recent', 'newest', 'oldest', 'rating_high', 'rating_low', 'helpful']).default('recent'),
});

const listAdminReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(REVIEW_STATUS).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  reported: z.coerce.boolean().optional(),
  search: z.string().trim().optional(),
  productId: z.string().regex(objectIdRegex).optional(),
});

module.exports = {
  createReviewSchema,
  updateReviewSchema,
  updateReviewStatusSchema,
  adminReplySchema,
  bulkReviewStatusSchema,
  listStoreReviewsQuerySchema,
  listAdminReviewsQuerySchema,
};

