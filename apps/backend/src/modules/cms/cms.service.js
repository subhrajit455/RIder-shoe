const Banner = require('./models/banner.model');
const CmsPage = require('./models/cmsPage.model');
const Enquiry = require('./models/enquiry.model');
const HomeSection = require('./models/homeSection.model');
const Product = require('../catalog/models/product.model');
const Variant = require('../catalog/models/variant.model');
const Category = require('../catalog/models/category.model');
require('../catalog/models/audience.model');
const AuditService = require('../audit/audit.service');
const AppError = require('../../core/errors/appError');

class CmsService {
  // ================= STOREFRONT PUBLIC METHODS =================

  /**
   * Retrieves active promotional banners
   */
  async getActiveBanners(position = null) {
    const now = new Date();
    const filter = {
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    };

    if (position) {
      filter.position = position.toUpperCase();
    }

    return Banner.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();
  }

  /**
   * Aggregates curated storefront homepage payload
   */
  async getHomePagePayload() {
    const [banners, featured, newArrivals, bestSellers, categories, homeSections] =
      await Promise.all([
        this.getActiveBanners('HERO_MAIN'),
        Product.find({ status: 'ACTIVE', isDeleted: false, isFeatured: true })
          .select('_id name slug brand colors pricing priceRange rating isFeatured isNewArrival isBestSeller category audience')
          .populate('category', 'name slug')
          .populate('audience', 'name slug')
          .sort({ createdAt: -1 })
          .limit(12)
          .lean(),
        Product.find({ status: 'ACTIVE', isDeleted: false, isNewArrival: true })
          .select('_id name slug brand colors pricing priceRange rating isFeatured isNewArrival isBestSeller category audience')
          .populate('category', 'name slug')
          .populate('audience', 'name slug')
          .sort({ createdAt: -1 })
          .limit(12)
          .lean(),
        Product.find({ status: 'ACTIVE', isDeleted: false, isBestSeller: true })
          .select('_id name slug brand colors pricing priceRange rating isFeatured isNewArrival isBestSeller category audience')
          .populate('category', 'name slug')
          .populate('audience', 'name slug')
          .sort({ isFeatured: -1, rating: -1, createdAt: -1 })
          .limit(16)
          .lean(),
        Category.find({ isActive: true, isDeleted: false })
          .select('_id name slug image sortOrder audience')
          .populate('audience', 'name slug')
          .sort({ sortOrder: 1 })
          .limit(6)
          .lean(),
        HomeSection.find({ isActive: true })
          .populate({
            path: 'products',
            match: { status: 'ACTIVE', isDeleted: false },
            select: '_id name slug brand colors pricing priceRange rating isFeatured isNewArrival isBestSeller category audience',
            populate: [
              { path: 'category', select: 'name slug' },
              { path: 'audience', select: 'name slug' },
            ],
          })
          .populate('categories', '_id name slug image')
          .populate('banners')
          .sort({ sortOrder: 1 })
          .lean(),
      ]);

    // Reliable fallback for banners: if no HERO_MAIN banners found, fetch any active banners
    let effectiveBanners = banners;
    if (!effectiveBanners || effectiveBanners.length === 0) {
      effectiveBanners = await this.getActiveBanners(null);
    }

    // Reliable fallback for products: if catalogue is active but items lack isFeatured/isNewArrival flags
    let fallbackActiveProducts = [];
    if (featured.length === 0 || newArrivals.length === 0 || bestSellers.length === 0) {
      fallbackActiveProducts = await Product.find({ status: 'ACTIVE', isDeleted: false })
        .select('_id name slug brand colors pricing priceRange rating isFeatured isNewArrival isBestSeller category audience')
        .populate('category', 'name slug')
        .populate('audience', 'name slug')
        .sort({ createdAt: -1 })
        .limit(16)
        .lean();
    }

    const effectiveFeatured = featured.length > 0 ? featured : fallbackActiveProducts.slice(0, 12);
    const effectiveNewArrivals = newArrivals.length > 0 ? newArrivals : fallbackActiveProducts.slice(0, 12);
    const effectiveBestSellers = bestSellers.length > 0 ? bestSellers : fallbackActiveProducts.slice(0, 16);

    const sectionProducts = homeSections.flatMap((s) => (s.products || []).filter(Boolean));
    const allProducts = [
      ...effectiveFeatured,
      ...effectiveNewArrivals,
      ...effectiveBestSellers,
      ...sectionProducts,
      ...fallbackActiveProducts,
    ];

    if (allProducts.length > 0) {
      const productIds = allProducts.map((p) => p._id);
      const variants = await Variant.find({
        product: { $in: productIds },
        isActive: true,
      })
        .select('_id product sku color size mrp sellingPrice stock')
        .lean();

      const variantsByProd = new Map();
      for (const v of variants) {
        const pId = v.product.toString();
        if (!variantsByProd.has(pId)) {
          variantsByProd.set(pId, []);
        }
        variantsByProd.get(pId).push(v);
      }

      for (const p of allProducts) {
        p.variants = variantsByProd.get(p._id.toString()) || [];
      }
    }

    const enrichedSections = homeSections.map((sec) => {
      const cleanProducts = Array.isArray(sec.products) ? sec.products.filter(Boolean) : [];
      if (cleanProducts.length > 0) {
        return { ...sec, products: cleanProducts };
      }

      if (sec.type === 'NEW_ARRIVALS') {
        const pool = effectiveNewArrivals.length > 0 ? effectiveNewArrivals : effectiveFeatured.length > 0 ? effectiveFeatured : allProducts;
        return { ...sec, products: pool.slice(0, 10) };
      }
      if (sec.type === 'BEST_SELLERS') {
        const pool = effectiveBestSellers.length > 0 ? effectiveBestSellers : effectiveFeatured.length > 0 ? effectiveFeatured : allProducts;
        return { ...sec, products: pool.slice(0, 10) };
      }
      if (
        sec.type === 'FEATURED_COLLECTION' ||
        sec.type === 'PRODUCT_CAROUSEL' ||
        sec.type === 'EDITORIAL_GRID' ||
        sec.type === 'PRODUCT_GRID'
      ) {
        const pool = effectiveFeatured.length > 0 ? effectiveFeatured : effectiveNewArrivals.length > 0 ? effectiveNewArrivals : allProducts;
        return { ...sec, products: pool.slice(0, 10) };
      }
      if (sec.type === 'FEATURED_CATEGORIES' && (!sec.categories || sec.categories.length === 0)) {
        return { ...sec, categories: categories.slice(0, 6) };
      }
      if (
        (sec.type === 'BANNER_GRID' || sec.type === 'GRID_BANNER' || sec.type === 'HERO_CAROUSEL') &&
        (!sec.banners || sec.banners.length === 0)
      ) {
        return { ...sec, banners: effectiveBanners.slice(0, 3) };
      }
      return sec;
    });

    return {
      banners: effectiveBanners,
      featured: effectiveFeatured,
      newArrivals: effectiveNewArrivals,
      bestSellers: effectiveBestSellers,
      categories,
      homeSections: enrichedSections,
    };
  }

  /**
   * Retrieves public static CMS page by slug
   */
  async getCmsPage(slug) {
    if (!slug) throw AppError.notFound('Page slug is required');

    const page = await CmsPage.findOne({
      slug: slug.toLowerCase().trim(),
      isActive: true,
    }).lean();

    if (!page) {
      throw AppError.notFound(`Page '${slug}' not found`);
    }

    return page;
  }

  /**
   * Validates Indian 6-digit postal code and returns delivery serviceability
   */
  checkPincodeServiceability(pincode) {
    const pin = String(pincode || '').trim();
    const pinRegex = /^[1-9][0-9]{5}$/;

    if (!pinRegex.test(pin)) {
      throw AppError.badRequest('Invalid postal code format: must be a valid 6-digit Indian PIN');
    }

    const firstDigit = pin[0];
    let estimatedDays = 3;
    let zone = 'North';

    if (['4', '5'].includes(firstDigit)) {
      zone = 'West / South';
      estimatedDays = 4;
    } else if (['7', '8'].includes(firstDigit)) {
      zone = 'East / North East';
      estimatedDays = 5;
    }

    return {
      pincode: pin,
      serviceable: true,
      codAvailable: true,
      estimatedDeliveryDays: estimatedDays,
      zone,
      message: `Standard delivery in ${estimatedDays} business days. Cash on delivery available.`,
    };
  }

  // ================= ADMIN BANNERS CRUD =================

  async listBannersAdmin(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.position) filter.position = query.position.toUpperCase();
    if (query.active !== undefined) filter.isActive = query.active === true || query.active === 'true';
    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ title: searchRegex }, { subtitle: searchRegex }];
    }

    const [banners, total] = await Promise.all([
      Banner.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      Banner.countDocuments(filter),
    ]);

    return {
      banners,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async createBanner(payload, adminUser) {
    const banner = await Banner.create(payload);

    await AuditService.record({
      actor: adminUser,
      action: 'BANNER_CREATED',
      entity: 'Banner',
      entityId: banner._id,
      after: { title: banner.title, position: banner.position },
    });

    return banner;
  }

  async getBannerById(id) {
    const banner = await Banner.findById(id).lean();
    if (!banner) throw AppError.notFound(`Banner ${id} not found`);
    return banner;
  }

  async updateBanner(id, payload, adminUser) {
    const before = await Banner.findById(id).lean();
    if (!before) throw AppError.notFound(`Banner ${id} not found`);

    const updated = await Banner.findByIdAndUpdate(id, payload, { new: true });

    await AuditService.record({
      actor: adminUser,
      action: 'BANNER_UPDATED',
      entity: 'Banner',
      entityId: id,
      before: { title: before.title, position: before.position, isActive: before.isActive },
      after: { title: updated.title, position: updated.position, isActive: updated.isActive },
    });

    return updated;
  }

  async deleteBanner(id, adminUser) {
    const banner = await Banner.findByIdAndDelete(id);
    if (!banner) throw AppError.notFound(`Banner ${id} not found`);

    await AuditService.record({
      actor: adminUser,
      action: 'BANNER_DELETED',
      entity: 'Banner',
      entityId: id,
      before: { title: banner.title },
    });

    return { success: true };
  }

  // ================= ADMIN CMS PAGES CRUD =================

  async listPagesAdmin(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.active !== undefined) filter.isActive = query.active === true || query.active === 'true';
    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ title: searchRegex }, { slug: searchRegex }];
    }

    const [pages, total] = await Promise.all([
      CmsPage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      CmsPage.countDocuments(filter),
    ]);

    return {
      pages,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async createPage(payload, adminUser) {
    const existing = await CmsPage.findOne({ slug: payload.slug.toLowerCase().trim() });
    if (existing) throw AppError.conflict(`Page with slug '${payload.slug}' already exists`);

    const page = await CmsPage.create(payload);

    await AuditService.record({
      actor: adminUser,
      action: 'CMS_PAGE_CREATED',
      entity: 'CmsPage',
      entityId: page._id,
      after: { slug: page.slug, title: page.title },
    });

    return page;
  }

  async getPageById(id) {
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const page = await CmsPage.findOne(isObjectId ? { _id: id } : { slug: id }).lean();
    if (!page) throw AppError.notFound(`Page ${id} not found`);
    return page;
  }

  async updatePage(id, payload, adminUser) {
    const before = await CmsPage.findById(id).lean();
    if (!before) throw AppError.notFound(`Page ${id} not found`);

    if (payload.slug && payload.slug !== before.slug) {
      const conflict = await CmsPage.findOne({ slug: payload.slug.toLowerCase().trim() });
      if (conflict) throw AppError.conflict(`Slug '${payload.slug}' is already taken`);
    }

    const updated = await CmsPage.findByIdAndUpdate(id, payload, { new: true });

    await AuditService.record({
      actor: adminUser,
      action: 'CMS_PAGE_UPDATED',
      entity: 'CmsPage',
      entityId: id,
      before: { slug: before.slug, title: before.title },
      after: { slug: updated.slug, title: updated.title },
    });

    return updated;
  }

  async deletePage(id, adminUser) {
    const page = await CmsPage.findByIdAndDelete(id);
    if (!page) throw AppError.notFound(`Page ${id} not found`);

    await AuditService.record({
      actor: adminUser,
      action: 'CMS_PAGE_DELETED',
      entity: 'CmsPage',
      entityId: id,
      before: { slug: page.slug, title: page.title },
    });

    return { success: true };
  }

  // ================= ADMIN HOME SECTIONS CRUD =================

  async listHomeSectionsAdmin(query = {}) {
    const filter = {};
    if (query.type) filter.type = query.type;
    if (query.active !== undefined) filter.isActive = query.active === true || query.active === 'true';

    const sections = await HomeSection.find(filter)
      .populate('products', 'name slug colors priceRange')
      .populate('categories', 'name slug image')
      .populate('banners', 'title subtitle position link image imageUrl')
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    return sections.map((sec) => ({
      ...sec,
      position: sec.sortOrder ?? 0,
    }));
  }

  async createHomeSection(payload, adminUser) {
    const data = {
      ...payload,
      sortOrder: payload.sortOrder ?? payload.position ?? 0,
    };
    const section = await HomeSection.create(data);

    await AuditService.record({
      actor: adminUser,
      action: 'HOME_SECTION_CREATED',
      entity: 'HomeSection',
      entityId: section._id,
      after: { title: section.title, type: section.type },
    });

    return {
      ...section.toObject(),
      position: section.sortOrder ?? 0,
    };
  }

  async getHomeSectionById(id) {
    const section = await HomeSection.findById(id)
      .populate('products', 'name slug colors priceRange')
      .populate('categories', 'name slug')
      .populate('banners', 'title position link')
      .lean();
    if (!section) throw AppError.notFound(`Home section ${id} not found`);
    return {
      ...section,
      position: section.sortOrder ?? 0,
    };
  }

  async updateHomeSection(id, payload, adminUser) {
    const before = await HomeSection.findById(id).lean();
    if (!before) throw AppError.notFound(`Home section ${id} not found`);

    const updateData = {
      ...payload,
      ...(payload.sortOrder !== undefined || payload.position !== undefined
        ? { sortOrder: payload.sortOrder ?? payload.position }
        : {}),
    };

    const updated = await HomeSection.findByIdAndUpdate(id, updateData, { new: true });

    await AuditService.record({
      actor: adminUser,
      action: 'HOME_SECTION_UPDATED',
      entity: 'HomeSection',
      entityId: id,
      before: { title: before.title, type: before.type },
      after: { title: updated.title, type: updated.type },
    });

    return {
      ...updated.toObject(),
      position: updated.sortOrder ?? 0,
    };
  }

  async deleteHomeSection(id, adminUser) {
    const section = await HomeSection.findByIdAndDelete(id);
    if (!section) throw AppError.notFound(`Home section ${id} not found`);

    await AuditService.record({
      actor: adminUser,
      action: 'HOME_SECTION_DELETED',
      entity: 'HomeSection',
      entityId: id,
      before: { title: section.title },
    });

    return { success: true };
  }

  async reorderHomeSections(orders, adminUser) {
    const bulkOps = orders.map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: { sortOrder: item.sortOrder ?? item.position ?? 0 } },
      },
    }));

    await HomeSection.bulkWrite(bulkOps);

    await AuditService.record({
      actor: adminUser,
      action: 'HOME_SECTIONS_REORDERED',
      entity: 'HomeSection',
      after: { count: orders.length },
    });

    return { success: true, count: orders.length };
  }

  // ================= ENQUIRIES =================

  async createEnquiry(data) {
    return Enquiry.create({
      name: data.name,
      email: data.email,
      phone: data.phone || '',
      subject: data.subject || 'General Enquiry',
      message: data.message,
    });
  }

  async listEnquiriesAdmin(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) filter.status = query.status.toUpperCase();
    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ name: searchRegex }, { email: searchRegex }, { subject: searchRegex }];
    }

    const [enquiries, total] = await Promise.all([
      Enquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Enquiry.countDocuments(filter),
    ]);

    return {
      enquiries,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getEnquiryById(id) {
    const enquiry = await Enquiry.findById(id).lean();
    if (!enquiry) throw AppError.notFound(`Enquiry ${id} not found`);
    return enquiry;
  }

  async replyToEnquiry(id, { text }, adminUser) {
    const enquiry = await Enquiry.findById(id);
    if (!enquiry) throw AppError.notFound(`Enquiry ${id} not found`);

    enquiry.reply = {
      text,
      repliedAt: new Date(),
      repliedBy: adminUser?._id,
    };
    enquiry.status = 'REPLIED';
    await enquiry.save();

    await AuditService.record({
      actor: adminUser,
      action: 'ENQUIRY_REPLIED',
      entity: 'Enquiry',
      entityId: id,
      after: { replyText: text, status: 'REPLIED' },
    });

    return enquiry;
  }

  async updateEnquiryStatus(id, { status }, adminUser) {
    const enquiry = await Enquiry.findById(id);
    if (!enquiry) throw AppError.notFound(`Enquiry ${id} not found`);

    const prev = enquiry.status;
    enquiry.status = status;
    await enquiry.save();

    await AuditService.record({
      actor: adminUser,
      action: 'ENQUIRY_STATUS_UPDATED',
      entity: 'Enquiry',
      entityId: id,
      before: { status: prev },
      after: { status },
    });

    return enquiry;
  }
}

module.exports = new CmsService();
