const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const bannerImageSchema = z.object({
  url: z.string().trim().min(1, 'Banner image must be a valid URL'),
  publicId: z.string().trim().optional().default(''),
});

const baseBannerObjectSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(150),
  subtitle: z.string().trim().max(250).optional().default(''),
  link: z.string().trim().optional().default('/'),
  position: z
    .enum(['HERO_MAIN', 'HERO_SIDE', 'CATEGORY_TOP', 'FOOTER_FEATURE'])
    .default('HERO_MAIN'),
  image: z.object({
    desktop: bannerImageSchema,
    mobile: bannerImageSchema.optional().nullable(),
  }),
  sortOrder: z.number().int().optional().default(0),
  startsAt: z.coerce.date().optional().nullable(),
  endsAt: z.coerce.date().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

function normalizeBannerInput(val) {
  if (!val || typeof val !== 'object') return val;
  const out = { ...val };
  if (!out.image && out.imageUrl) {
    out.image = { desktop: { url: String(out.imageUrl).trim(), publicId: '' } };
  }
  if (!out.link && out.linkUrl) {
    out.link = String(out.linkUrl).trim();
  }
  return out;
}

const createBannerSchema = z.preprocess(normalizeBannerInput, baseBannerObjectSchema);

const updateBannerSchema = z.preprocess(normalizeBannerInput, baseBannerObjectSchema.partial());

const createCmsPageSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(5, 'Content must be at least 5 characters'),
  seo: z
    .object({
      title: z.string().trim().max(200).optional().default(''),
      description: z.string().trim().max(500).optional().default(''),
    })
    .optional(),
  isActive: z.boolean().optional().default(true),
});

const updateCmsPageSchema = createCmsPageSchema.partial();

const HOME_SECTION_TYPES = [
  'HERO_CAROUSEL',
  'FEATURED_CATEGORIES',
  'PRODUCT_CAROUSEL',
  'GRID_BANNER',
  'TEXT_BLOCK',
  'FEATURED_COLLECTION',
  'BEST_SELLERS',
  'NEW_ARRIVALS',
  'EDITORIAL_GRID',
  'BANNER_GRID',
];

const createHomeSectionSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    subtitle: z.string().trim().max(250).optional().default(''),
    type: z.enum(HOME_SECTION_TYPES),
    products: z.array(z.string().regex(objectIdRegex)).optional().default([]),
    categories: z.array(z.string().regex(objectIdRegex)).optional().default([]),
    banners: z.array(z.string().regex(objectIdRegex)).optional().default([]),
    content: z.string().trim().optional().default(''),
    sortOrder: z.coerce.number().int().optional(),
    position: z.coerce.number().int().optional(),
    isActive: z.boolean().optional().default(true),
    config: z.record(z.any()).optional().default({}),
  })
  .transform((data) => ({
    ...data,
    sortOrder: data.sortOrder ?? data.position ?? 0,
  }));

const updateHomeSectionSchema = z
  .object({
    title: z.string().trim().min(1).max(150).optional(),
    subtitle: z.string().trim().max(250).optional(),
    type: z.enum(HOME_SECTION_TYPES).optional(),
    products: z.array(z.string().regex(objectIdRegex)).optional(),
    categories: z.array(z.string().regex(objectIdRegex)).optional(),
    banners: z.array(z.string().regex(objectIdRegex)).optional(),
    content: z.string().trim().optional(),
    sortOrder: z.coerce.number().int().optional(),
    position: z.coerce.number().int().optional(),
    isActive: z.boolean().optional(),
    config: z.record(z.any()).optional(),
  })
  .transform((data) => ({
    ...data,
    ...(data.sortOrder !== undefined || data.position !== undefined
      ? { sortOrder: data.sortOrder ?? data.position }
      : {}),
  }));

const homeSectionOrderItemSchema = z
  .object({
    id: z.string().regex(objectIdRegex),
    sortOrder: z.coerce.number().int().optional(),
    position: z.coerce.number().int().optional(),
  })
  .transform((item) => ({
    id: item.id,
    sortOrder: item.sortOrder ?? item.position ?? 0,
  }));

const reorderHomeSectionsSchema = z
  .object({
    orders: z.array(homeSectionOrderItemSchema).optional(),
    sections: z.array(homeSectionOrderItemSchema).optional(),
  })
  .or(z.array(homeSectionOrderItemSchema))
  .transform((val) => {
    const list = Array.isArray(val) ? val : val.orders || val.sections || [];
    return {
      orders: list,
      sections: list,
    };
  })
  .refine((data) => Array.isArray(data.orders) && data.orders.length > 0, {
    message: 'Orders array cannot be empty',
    path: ['orders'],
  });

const listCmsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  position: z.string().trim().optional(),
  type: z.string().trim().optional(),
  active: z.coerce.boolean().optional(),
});

module.exports = {
  createBannerSchema,
  updateBannerSchema,
  createCmsPageSchema,
  updateCmsPageSchema,
  createHomeSectionSchema,
  updateHomeSectionSchema,
  reorderHomeSectionsSchema,
  listCmsQuerySchema,
};

