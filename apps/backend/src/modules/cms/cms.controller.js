const cmsService = require('./cms.service');
const shippingService = require('../shipping/shipping.service');
const { sendSuccess } = require('../../core/http/response');

class CmsController {
  // Storefront Public
  async getHomePage(req, res, next) {
    try {
      const data = await cmsService.getHomePagePayload();
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return sendSuccess(res, {
        message: 'Home page payload retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getBanners(req, res, next) {
    try {
      const data = await cmsService.getActiveBanners(req.query.position);
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return sendSuccess(res, {
        message: 'Active banners retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getCmsPage(req, res, next) {
    try {
      const data = await cmsService.getCmsPage(req.params.slug);
      return sendSuccess(res, {
        message: 'Page content retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async checkPincode(req, res, next) {
    try {
      const data = await shippingService.checkServiceability(req.params.pin);
      return sendSuccess(res, {
        message: 'Pincode serviceability checked',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async submitEnquiry(req, res, next) {
    try {
      const data = await cmsService.createEnquiry(req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Thank you for your enquiry. Our luxury concierge will respond shortly.',
        data: {
          id: data._id,
          name: data.name,
          email: data.email,
          createdAt: data.createdAt,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  // Admin Banners
  async listBannersAdmin(req, res, next) {
    try {
      const result = await cmsService.listBannersAdmin(req.query);
      return sendSuccess(res, {
        message: 'Banners retrieved successfully',
        data: result.banners,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createBanner(req, res, next) {
    try {
      const banner = await cmsService.createBanner(req.body, req.user);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Banner created successfully',
        data: banner,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getBannerById(req, res, next) {
    try {
      const banner = await cmsService.getBannerById(req.params.id);
      return sendSuccess(res, {
        message: 'Banner details retrieved successfully',
        data: banner,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateBanner(req, res, next) {
    try {
      const banner = await cmsService.updateBanner(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'Banner updated successfully',
        data: banner,
      });
    } catch (err) {
      return next(err);
    }
  }

  async deleteBanner(req, res, next) {
    try {
      const result = await cmsService.deleteBanner(req.params.id, req.user);
      return sendSuccess(res, {
        message: 'Banner deleted successfully',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Admin CMS Pages
  async listPagesAdmin(req, res, next) {
    try {
      const result = await cmsService.listPagesAdmin(req.query);
      return sendSuccess(res, {
        message: 'CMS pages retrieved successfully',
        data: result.pages,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createPage(req, res, next) {
    try {
      const page = await cmsService.createPage(req.body, req.user);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'CMS page created successfully',
        data: page,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getPageById(req, res, next) {
    try {
      const page = await cmsService.getPageById(req.params.id);
      return sendSuccess(res, {
        message: 'CMS page retrieved successfully',
        data: page,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updatePage(req, res, next) {
    try {
      const page = await cmsService.updatePage(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'CMS page updated successfully',
        data: page,
      });
    } catch (err) {
      return next(err);
    }
  }

  async deletePage(req, res, next) {
    try {
      const result = await cmsService.deletePage(req.params.id, req.user);
      return sendSuccess(res, {
        message: 'CMS page deleted successfully',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Admin Home Sections
  async listHomeSectionsAdmin(req, res, next) {
    try {
      const sections = await cmsService.listHomeSectionsAdmin(req.query);
      return sendSuccess(res, {
        message: 'Home sections retrieved successfully',
        data: sections,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createHomeSection(req, res, next) {
    try {
      const section = await cmsService.createHomeSection(req.body, req.user);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Home section created successfully',
        data: section,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getHomeSectionById(req, res, next) {
    try {
      const section = await cmsService.getHomeSectionById(req.params.id);
      return sendSuccess(res, {
        message: 'Home section retrieved successfully',
        data: section,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateHomeSection(req, res, next) {
    try {
      const section = await cmsService.updateHomeSection(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'Home section updated successfully',
        data: section,
      });
    } catch (err) {
      return next(err);
    }
  }

  async deleteHomeSection(req, res, next) {
    try {
      const result = await cmsService.deleteHomeSection(req.params.id, req.user);
      return sendSuccess(res, {
        message: 'Home section deleted successfully',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async reorderHomeSections(req, res, next) {
    try {
      const orders =
        req.body.orders || req.body.sections || (Array.isArray(req.body) ? req.body : []);
      const result = await cmsService.reorderHomeSections(orders, req.user);
      return sendSuccess(res, {
        message: 'Home sections reordered successfully',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  // Admin Enquiries
  async listEnquiriesAdmin(req, res, next) {
    try {
      const result = await cmsService.listEnquiriesAdmin(req.query);
      return sendSuccess(res, {
        message: 'Enquiries retrieved successfully',
        data: result.enquiries,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getEnquiryById(req, res, next) {
    try {
      const enquiry = await cmsService.getEnquiryById(req.params.id);
      return sendSuccess(res, {
        message: 'Enquiry retrieved successfully',
        data: enquiry,
      });
    } catch (err) {
      return next(err);
    }
  }

  async replyToEnquiry(req, res, next) {
    try {
      const enquiry = await cmsService.replyToEnquiry(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'Enquiry reply recorded successfully',
        data: enquiry,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateEnquiryStatus(req, res, next) {
    try {
      const enquiry = await cmsService.updateEnquiryStatus(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'Enquiry status updated successfully',
        data: enquiry,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new CmsController();
