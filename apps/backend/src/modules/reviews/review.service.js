const Review = require('./models/review.model');
const Product = require('../catalog/models/product.model');
const Order = require('../orders/models/order.model');
const Settings = require('../settings/models/settings.model');
const AuditService = require('../audit/audit.service');
const eventBus = require('../../core/events/eventBus');
const AppError = require('../../core/errors/appError');
const {
  ORDER_STATUS,
  REVIEW_STATUS,
  MODERATION_MODE,
  EVENT_NAMES,
  FIT_FEEDBACK,
} = require('@younora/shared-constants');

const DEFAULT_BANNED_WORDS = [
  'scam',
  'fraud',
  'fake',
  'cheat',
  'horrible',
  'counterfeit',
  'thief',
  'stolen',
  'bogus',
];

class ReviewService {
  /**
   * Recalculates aggregate ratings for a product counting ONLY VISIBLE reviews (§8.6).
   */
  async recalculateProductRatings(productId) {
    const visibleReviews = await Review.find({
      product: productId,
      status: REVIEW_STATUS.VISIBLE,
    })
      .select('rating')
      .lean();

    const count = visibleReviews.length;
    const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    if (count === 0) {
      await Product.findByIdAndUpdate(productId, {
        rating: {
          avg: 0,
          count: 0,
          breakdown,
        },
      });
      return { avg: 0, count: 0, breakdown };
    }

    let sum = 0;
    for (const r of visibleReviews) {
      sum += r.rating;
      if (breakdown[r.rating] !== undefined) {
        breakdown[r.rating] += 1;
      }
    }

    const avg = Number((sum / count).toFixed(1));

    await Product.findByIdAndUpdate(productId, {
      rating: {
        avg,
        count,
        breakdown,
      },
    });

    return { avg, count, breakdown };
  }

  /**
   * Detects banned words in text against configured review settings
   */
  async detectBannedWords(text) {
    if (!text) return [];
    const settings = await Settings.getSettings();
    const bannedWords =
      Array.isArray(settings.reviews?.bannedWords) && settings.reviews.bannedWords.length > 0
        ? settings.reviews.bannedWords
        : DEFAULT_BANNED_WORDS;

    const lower = text.toLowerCase();
    const detected = [];

    for (const word of bannedWords) {
      const trimmed = word.trim().toLowerCase();
      if (!trimmed) continue;
      // Word boundary or substring check
      const regex = new RegExp(`\\b${trimmed}\\b`, 'i');
      if (regex.test(lower) || lower.includes(trimmed)) {
        detected.push(trimmed);
      }
    }

    return [...new Set(detected)];
  }

  /**
   * Customer creates a review (Verified purchase only, max 1 review per product per order).
   */
  async createReview(customerId, payload) {
    const { productId, orderId, variantId, rating, title, comment, _photos, fitFeedback } = payload;

    // 1. Verify product exists
    const product = await Product.findById(productId);
    if (!product || product.isDeleted) {
      throw AppError.notFound('Product not found or unavailable');
    }

    // 2. Verified Purchase Gate (§8.6)
    const order = await Order.findOne({
      _id: orderId,
      customer: customerId,
    }).lean();

    if (!order) {
      throw AppError.forbidden('You can only review products from your own orders');
    }

    // Order must be DELIVERED or COMPLETED
    if (order.status !== ORDER_STATUS.DELIVERED && order.status !== ORDER_STATUS.COMPLETED) {
      throw AppError.badRequest(
        'Reviews can only be submitted once the order has been delivered'
      );
    }

    // Target product must be present in the order
    const hasProduct = (order.items || []).some(
      (item) => item.product.toString() === productId.toString()
    );
    if (!hasProduct) {
      throw AppError.badRequest('This order does not contain the reviewed product');
    }

    // 3. Duplicate Review Gate (strictly 1 review per product per order)
    const existing = await Review.findOne({
      customer: customerId,
      product: productId,
      order: orderId,
    });
    if (existing) {
      throw AppError.conflict('You have already submitted a review for this product on this order');
    }

    // 4. Moderation & Banned Words Detection
    const combinedText = `${title || ''} ${comment}`;
    const bannedWordsDetected = await this.detectBannedWords(combinedText);

    const settings = await Settings.getSettings();
    const moderationMode = settings.reviews?.moderationMode || MODERATION_MODE.AUTO;

    let status = REVIEW_STATUS.VISIBLE;
    if (bannedWordsDetected.length > 0) {
      status = REVIEW_STATUS.PENDING;
    } else if (moderationMode === MODERATION_MODE.HOLD) {
      status = REVIEW_STATUS.PENDING;
    }

    // 5. Create Review (S6: review photos removed; clean empty array saved)
    const review = await Review.create({
      customer: customerId,
      product: productId,
      variant: variantId || null,
      order: orderId,
      isVerifiedPurchase: true,
      rating,
      title: title || '',
      comment,
      photos: [],
      fitFeedback: fitFeedback || FIT_FEEDBACK.TRUE_TO_SIZE,
      status,
      bannedWordsDetected,
      hiddenReason:
        bannedWordsDetected.length > 0 ? 'Automatic hold: sensitive/banned words detected' : null,
    });

    // 6. Recalculate aggregates if visible
    if (status === REVIEW_STATUS.VISIBLE) {
      await this.recalculateProductRatings(productId);
    }

    // 7. Emit review.created event
    eventBus.publish(EVENT_NAMES.REVIEW_CREATED, {
      reviewId: review._id,
      productId: review.product,
      customerId: review.customer,
      rating: review.rating,
      status: review.status,
    });

    return review;
  }

  /**
   * Public Storefront: Paginated VISIBLE reviews with rating summary & fit feedback breakdown
   */
  async getStorefrontReviews(productSlugOrId, query = {}) {
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(productSlugOrId);
    const product = await Product.findOne(
      isObjectId ? { _id: productSlugOrId } : { slug: productSlugOrId }
    ).lean();

    if (!product || product.isDeleted) {
      throw AppError.notFound('Product not found');
    }

    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {
      product: product._id,
      status: REVIEW_STATUS.VISIBLE,
    };

    if (query.rating) {
      filter.rating = parseInt(query.rating, 10);
    }

    let sort = { createdAt: -1 };
    if (query.sort === 'oldest') {
      sort = { createdAt: 1 };
    } else if (query.sort === 'rating_high') {
      sort = { rating: -1, createdAt: -1 };
    } else if (query.sort === 'rating_low') {
      sort = { rating: 1, createdAt: -1 };
    } else if (query.sort === 'helpful') {
      sort = { helpfulCount: -1, createdAt: -1 };
    }

    const [reviews, total, allVisibleReviews] = await Promise.all([
      Review.find(filter)
        .populate('customer', 'name')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
      Review.find({ product: product._id, status: REVIEW_STATUS.VISIBLE })
        .select('fitFeedback')
        .lean(),
    ]);

    // Fit feedback percentages
    const totalVisible = allVisibleReviews.length;
    let runsSmallCount = 0;
    let trueToSizeCount = 0;
    let runsLargeCount = 0;

    for (const r of allVisibleReviews) {
      if (r.fitFeedback === FIT_FEEDBACK.RUNS_SMALL) runsSmallCount++;
      else if (r.fitFeedback === FIT_FEEDBACK.RUNS_LARGE) runsLargeCount++;
      else trueToSizeCount++;
    }

    const fitSummary = {
      total: totalVisible,
      runsSmallPercent: totalVisible > 0 ? Math.round((runsSmallCount / totalVisible) * 100) : 0,
      trueToSizePercent: totalVisible > 0 ? Math.round((trueToSizeCount / totalVisible) * 100) : 0,
      runsLargePercent: totalVisible > 0 ? Math.round((runsLargeCount / totalVisible) * 100) : 0,
    };

    // Mask customer name for privacy on public storefront (e.g. "Sakirul I." or "A***")
    const sanitizedReviews = reviews.map((r) => {
      let reviewerName = 'Verified Buyer';
      if (r.customer?.name) {
        const parts = r.customer.name.trim().split(' ');
        reviewerName =
          parts.length > 1
            ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
            : parts[0];
      }
      return {
        _id: r._id,
        reviewerName,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        photos: [], // S6: dropped photo attachments from public storefront responses
        fitFeedback: r.fitFeedback,
        isVerifiedPurchase: r.isVerifiedPurchase,
        helpfulCount: r.helpfulCount,
        adminReply: r.adminReply
          ? {
              text: r.adminReply.text,
              at: r.adminReply.at,
              byName: r.adminReply.by?.name || 'Younora Concierge',
            }
          : null,
        createdAt: r.createdAt,
      };
    });

    return {
      product: {
        id: product._id,
        name: product.name,
        slug: product.slug,
        rating: product.rating || { avg: 0, count: 0, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      },
      fitSummary,
      reviews: sanitizedReviews,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Customer views their own submitted reviews
   */
  async getCustomerReviews(customerId, query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { customer: customerId };

    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate('product', 'name slug images thumbnail priceRange')
        .populate('order', 'orderNo createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
    ]);

    return {
      reviews,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Customer updates their own review
   */
  async updateReview(customerId, reviewId, payload) {
    const review = await Review.findOne({ _id: reviewId, customer: customerId });
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    if (payload.rating !== undefined) review.rating = payload.rating;
    if (payload.title !== undefined) review.title = payload.title;
    if (payload.comment !== undefined) review.comment = payload.comment;
    if (payload.photos !== undefined) review.photos = [];
    if (payload.fitFeedback !== undefined) review.fitFeedback = payload.fitFeedback;

    // Re-check banned words if title or comment changed
    const combinedText = `${review.title} ${review.comment}`;
    const detected = await this.detectBannedWords(combinedText);
    review.bannedWordsDetected = detected;

    if (detected.length > 0) {
      review.status = REVIEW_STATUS.PENDING;
      review.hiddenReason = 'Automatic hold: sensitive/banned words detected';
    }

    await review.save();
    await this.recalculateProductRatings(review.product);

    return review;
  }

  /**
   * Customer deletes their own review
   */
  async deleteReview(customerId, reviewId) {
    const review = await Review.findOneAndDelete({ _id: reviewId, customer: customerId });
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    await this.recalculateProductRatings(review.product);
    return { success: true };
  }

  /**
   * Mark a review as helpful (atomic upvote, 1 per user)
   */
  async markHelpful(customerId, reviewId) {
    const review = await Review.findById(reviewId);
    if (!review || review.status !== REVIEW_STATUS.VISIBLE) {
      throw AppError.notFound('Review not found');
    }

    const alreadyMarked = (review.helpfulUsers || []).some(
      (uid) => uid.toString() === customerId.toString()
    );

    if (alreadyMarked) {
      return { helpfulCount: review.helpfulCount, marked: true };
    }

    const updated = await Review.findByIdAndUpdate(
      reviewId,
      {
        $addToSet: { helpfulUsers: customerId },
        $inc: { helpfulCount: 1 },
      },
      { new: true }
    );

    return { helpfulCount: updated.helpfulCount, marked: true };
  }

  /**
   * Report a review for abuse/spam (atomic flag, 1 per user)
   */
  async reportReview(customerId, reviewId) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    const updated = await Review.findByIdAndUpdate(
      reviewId,
      {
        $addToSet: { reportedUsers: customerId },
        $inc: { reportedCount: 1 },
      },
      { new: true }
    );

    return { reportedCount: updated.reportedCount, reported: true };
  }

  // ================= ADMIN MODERATION METHODS =================

  /**
   * Admin lists and filters reviews with CRM controls
   */
  async listAdminReviews(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) {
      filter.status = query.status;
    }
    if (query.rating) {
      filter.rating = parseInt(query.rating, 10);
    }
    if (query.productId) {
      filter.product = query.productId;
    }
    if (query.reported === true || query.reported === 'true') {
      filter.reportedCount = { $gt: 0 };
    }
    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ title: searchRegex }, { comment: searchRegex }];
    }

    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate('product', 'name slug images rating')
        .populate('customer', 'name email phone')
        .populate('order', 'orderNo')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
    ]);

    return {
      reviews,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin updates review status (hide/show/pending) with reason
   */
  async updateReviewStatusAdmin(reviewId, { status, hiddenReason }, adminUser) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    const previousStatus = review.status;
    review.status = status;
    if (hiddenReason !== undefined) {
      review.hiddenReason = hiddenReason;
    }
    await review.save();

    // Recalculate product aggregate ratings whenever status changes
    await this.recalculateProductRatings(review.product);

    await AuditService.record({
      actor: adminUser,
      action: 'REVIEW_STATUS_UPDATED',
      entity: 'Review',
      entityId: review._id,
      before: { status: previousStatus },
      after: { status, hiddenReason: review.hiddenReason },
    });

    return review;
  }

  /**
   * Admin submits official reply to a review
   */
  async replyToReviewAdmin(reviewId, body = {}, adminUser) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    const replyText = (body?.text || body?.reply || '').trim();
    if (!replyText || replyText.length < 2) {
      throw AppError.badRequest('Reply text must be at least 2 characters');
    }

    review.adminReply = {
      text: replyText,
      by: {
        id: adminUser?._id,
        name: adminUser?.name || 'Younora Concierge',
        role: adminUser?.role || 'STAFF',
      },
      at: new Date(),
    };

    await review.save();

    await AuditService.record({
      actor: adminUser,
      action: 'REVIEW_REPLIED',
      entity: 'Review',
      entityId: review._id,
      after: { adminReply: review.adminReply },
    });

    return review;
  }

  /**
   * Admin deletes a review
   */
  async deleteReviewAdmin(reviewId, adminUser) {
    const review = await Review.findByIdAndDelete(reviewId);
    if (!review) {
      throw AppError.notFound('Review not found');
    }

    await this.recalculateProductRatings(review.product);

    await AuditService.record({
      actor: adminUser,
      action: 'REVIEW_DELETED',
      entity: 'Review',
      entityId: review._id,
      before: {
        product: review.product,
        rating: review.rating,
        comment: review.comment,
      },
    });

    return { success: true };
  }

  /**
   * Admin bulk updates status for multiple reviews
   */
  async bulkUpdateReviewStatusAdmin({ reviewIds, status, hiddenReason }, adminUser) {
    const reviews = await Review.find({ _id: { $in: reviewIds } });
    if (!reviews.length) {
      throw AppError.notFound('No matching reviews found for bulk update');
    }

    const productIdsToRecalculate = [...new Set(reviews.map((r) => r.product.toString()))];

    await Review.updateMany(
      { _id: { $in: reviewIds } },
      {
        $set: {
          status,
          hiddenReason: hiddenReason || null,
        },
      }
    );

    // Recalculate aggregates for all affected products
    await Promise.all(
      productIdsToRecalculate.map((pid) => this.recalculateProductRatings(pid))
    );

    await AuditService.record({
      actor: adminUser,
      action: 'REVIEW_BULK_STATUS_UPDATED',
      entity: 'Review',
      after: { reviewIds, status, hiddenReason, count: reviews.length },
    });

    return {
      updatedCount: reviews.length,
      affectedProducts: productIdsToRecalculate.length,
    };
  }
}

module.exports = new ReviewService();

