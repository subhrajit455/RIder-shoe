'use strict';

const assert = require('node:assert/strict');
const {
  createReviewSchema,
  updateReviewSchema,
  updateReviewStatusSchema,
  bulkReviewStatusSchema,
  adminReplySchema,
} = require('../../src/modules/reviews/review.validation');
const {
  createManualReturnSchema,
} = require('../../src/modules/manualReturns/manualReturn.validation');
const { REVIEW_STATUS, CONDITION, RETURN_REASONS, RETURN_REFUND_MODE } = require('@younora/shared-constants');

describe('Phase S6: Reviews & Returns Simplification Parity Tests', () => {
  const validObjectId = '507f1f77bcf86cd799439011';

  describe('Review Validation & Photo Dropping (S6 §6.7)', () => {
    it('accepts review creation without photos and defaults photos to empty array', () => {
      const payload = {
        productId: validObjectId,
        orderId: validObjectId,
        rating: 5,
        title: 'Exquisite weave',
        comment: 'The banarasi zari embroidery is remarkably authentic.',
      };

      const parsed = createReviewSchema.parse(payload);
      assert.deepEqual(parsed.photos, []);
      assert.equal(parsed.rating, 5);
      assert.equal(parsed.comment, payload.comment);
    });

    it('accepts review update without photos and defaults photos to empty array', () => {
      const updatePayload = {
        rating: 4,
        comment: 'Updated review feedback with luxurious handfeel.',
      };

      const parsed = updateReviewSchema.parse(updatePayload);
      assert.deepEqual(parsed.photos, []);
      assert.equal(parsed.rating, 4);
      assert.equal(parsed.comment, updatePayload.comment);
    });

    it('accepts photos additively on create but strips or defaults cleanly', () => {
      const payload = {
        productId: validObjectId,
        orderId: validObjectId,
        rating: 4,
        comment: 'Beautiful garment texture and comfort.',
        photos: [{ url: 'https://cdn.younora.com/silk-anarkali.jpg' }],
      };

      const parsed = createReviewSchema.parse(payload);
      assert.ok(Array.isArray(parsed.photos));
    });

    it('pre-processes legacy APPROVED and REJECTED statuses into VISIBLE and HIDDEN', () => {
      const approvedParsed = updateReviewStatusSchema.parse({ status: 'APPROVED' });
      assert.equal(approvedParsed.status, REVIEW_STATUS.VISIBLE);

      const rejectedParsed = updateReviewStatusSchema.parse({ status: 'REJECTED' });
      assert.equal(rejectedParsed.status, REVIEW_STATUS.HIDDEN);

      const visibleParsed = updateReviewStatusSchema.parse({ status: REVIEW_STATUS.VISIBLE });
      assert.equal(visibleParsed.status, REVIEW_STATUS.VISIBLE);
    });

    it('bulk review status preprocessor accepts APPROVED and maps to VISIBLE', () => {
      const bulkParsed = bulkReviewStatusSchema.parse({
        reviewIds: [validObjectId],
        status: 'APPROVED',
      });
      assert.equal(bulkParsed.status, REVIEW_STATUS.VISIBLE);
    });

    it('admin reply schema accepts both text and legacy reply key', () => {
      const withText = adminReplySchema.parse({ text: 'Thank you for choosing Younora couture.' });
      assert.equal(withText.text, 'Thank you for choosing Younora couture.');

      const withReply = adminReplySchema.parse({ reply: 'Thank you for visiting our Mehrauli atelier.' });
      assert.equal(withReply.text, 'Thank you for visiting our Mehrauli atelier.');
    });
  });

  describe('Manual Returns Desk & FIFO Restock Toggle (S6 §6.7)', () => {
    it('validates return items with explicit restock toggle defaulting to true', () => {
      const payload = {
        orderId: validObjectId,
        items: [
          {
            variantId: validObjectId,
            qty: 1,
            condition: CONDITION.RESELLABLE,
            reason: RETURN_REASONS.WRONG_SIZE,
            restock: true,
          },
        ],
        refund: {
          mode: RETURN_REFUND_MODE.BANK,
          amount: 450000,
          reference: 'UTR-20261116-98124',
        },
        callNotes: 'Client called concierge desk requesting size exchange.',
      };

      const parsed = createManualReturnSchema.parse(payload);
      assert.equal(parsed.items[0].restock, true);
      assert.equal(parsed.items[0].condition, CONDITION.RESELLABLE);
      assert.equal(parsed.callNotes, 'Client called concierge desk requesting size exchange.');
    });

    it('preprocesses string aliases like NEW_UNOPENED, SIZE_MISFIT, and STORE_CREDIT', () => {
      const payload = {
        orderId: validObjectId,
        items: [
          {
            variantId: validObjectId,
            qty: 1,
            condition: 'NEW_UNOPENED',
            reason: 'SIZE_MISFIT',
          },
        ],
        refund: {
          mode: 'STORE_CREDIT',
          amount: 450000,
        },
      };

      const parsed = createManualReturnSchema.parse(payload);
      assert.equal(parsed.items[0].condition, CONDITION.RESELLABLE);
      assert.equal(parsed.items[0].reason, RETURN_REASONS.WRONG_SIZE);
      assert.equal(parsed.refund.mode, RETURN_REFUND_MODE.NONE);
      assert.equal(parsed.items[0].restock, true); // defaulted to true
    });

    it('allows restock toggle to be explicitly false for damaged/quarantined items', () => {
      const payload = {
        orderId: validObjectId,
        items: [
          {
            variantId: validObjectId,
            qty: 1,
            condition: CONDITION.DAMAGED,
            reason: RETURN_REASONS.DAMAGED,
            restock: false,
          },
        ],
        refund: {
          mode: RETURN_REFUND_MODE.NONE,
          amount: 250000,
        },
      };

      const parsed = createManualReturnSchema.parse(payload);
      assert.equal(parsed.items[0].restock, false);
      assert.equal(parsed.items[0].condition, CONDITION.DAMAGED);
    });
  });
});
