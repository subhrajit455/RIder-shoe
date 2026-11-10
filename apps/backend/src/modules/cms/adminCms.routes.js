const express = require('express');
const cmsController = require('./cms.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const validate = require('../../core/middleware/validate');
const {
  createBannerSchema,
  updateBannerSchema,
  createCmsPageSchema,
  updateCmsPageSchema,
  createHomeSectionSchema,
  updateHomeSectionSchema,
  reorderHomeSectionsSchema,
  listCmsQuerySchema,
} = require('./cms.validation');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');
const { z } = require('zod');

const adminCmsRouter = express.Router();

adminCmsRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

const requireCms = requirePermission(PERMISSIONS.CMS_MANAGE);

// Banners
adminCmsRouter.get('/banners', requireCms, validate({ query: listCmsQuerySchema }), (req, res, next) =>
  cmsController.listBannersAdmin(req, res, next)
);
adminCmsRouter.post('/banners', requireCms, validate({ body: createBannerSchema }), (req, res, next) =>
  cmsController.createBanner(req, res, next)
);
adminCmsRouter.get('/banners/:id', requireCms, (req, res, next) =>
  cmsController.getBannerById(req, res, next)
);
adminCmsRouter.patch('/banners/:id', requireCms, validate({ body: updateBannerSchema }), (req, res, next) =>
  cmsController.updateBanner(req, res, next)
);
adminCmsRouter.delete('/banners/:id', requireCms, (req, res, next) =>
  cmsController.deleteBanner(req, res, next)
);

// CMS Pages
adminCmsRouter.get('/pages', requireCms, validate({ query: listCmsQuerySchema }), (req, res, next) =>
  cmsController.listPagesAdmin(req, res, next)
);
adminCmsRouter.post('/pages', requireCms, validate({ body: createCmsPageSchema }), (req, res, next) =>
  cmsController.createPage(req, res, next)
);
adminCmsRouter.get('/pages/:id', requireCms, (req, res, next) =>
  cmsController.getPageById(req, res, next)
);
adminCmsRouter.patch('/pages/:id', requireCms, validate({ body: updateCmsPageSchema }), (req, res, next) =>
  cmsController.updatePage(req, res, next)
);
adminCmsRouter.delete('/pages/:id', requireCms, (req, res, next) =>
  cmsController.deletePage(req, res, next)
);

// Home Sections
adminCmsRouter.get('/home-sections', requireCms, (req, res, next) =>
  cmsController.listHomeSectionsAdmin(req, res, next)
);
adminCmsRouter.post('/home-sections', requireCms, validate({ body: createHomeSectionSchema }), (req, res, next) =>
  cmsController.createHomeSection(req, res, next)
);
adminCmsRouter.post('/home-sections/reorder', requireCms, validate({ body: reorderHomeSectionsSchema }), (req, res, next) =>
  cmsController.reorderHomeSections(req, res, next)
);
adminCmsRouter.get('/home-sections/:id', requireCms, (req, res, next) =>
  cmsController.getHomeSectionById(req, res, next)
);
adminCmsRouter.patch('/home-sections/:id', requireCms, validate({ body: updateHomeSectionSchema }), (req, res, next) =>
  cmsController.updateHomeSection(req, res, next)
);
adminCmsRouter.delete('/home-sections/:id', requireCms, (req, res, next) =>
  cmsController.deleteHomeSection(req, res, next)
);

// Enquiries
const enquiryReplySchema = z.object({
  text: z.string().trim().min(2, 'Reply text is required').max(2000),
});
const enquiryStatusSchema = z.object({
  status: z.enum(['NEW', 'REPLIED', 'CLOSED']),
});

adminCmsRouter.get('/enquiries', requireCms, validate({ query: listCmsQuerySchema }), (req, res, next) =>
  cmsController.listEnquiriesAdmin(req, res, next)
);
adminCmsRouter.get('/enquiries/:id', requireCms, (req, res, next) =>
  cmsController.getEnquiryById(req, res, next)
);
adminCmsRouter.post('/enquiries/:id/reply', requireCms, validate({ body: enquiryReplySchema }), (req, res, next) =>
  cmsController.replyToEnquiry(req, res, next)
);
adminCmsRouter.patch('/enquiries/:id/status', requireCms, validate({ body: enquiryStatusSchema }), (req, res, next) =>
  cmsController.updateEnquiryStatus(req, res, next)
);

module.exports = adminCmsRouter;

