# Product Reviews & Moderation Module (`modules/reviews`)

## Overview & Architecture
The Product Reviews module (docs/PLAN.md §8.6, §11, §16.7) provides verified-buyer product reviews, fit feedback, upvotes, reporting, automated profanity/banned-word holds, and complete CRM moderation.

### Key Capabilities
1. **Verified Purchase Only Gate:**
   - Only customers with a `DELIVERED` or `COMPLETED` order containing the target product may submit a review.
   - Enforces strictly **one review per product per order** via the compound unique index `{ customer: 1, product: 1, order: 1 }`.
2. **Review Attributes & Fit Feedback:**
   - Rating: Integer 1 to 5.
   - Title, comment, and up to 5 photos.
   - `fitFeedback`: `RUNS_SMALL | TRUE_TO_SIZE | RUNS_LARGE`.
3. **Automated Moderation & Banned Words Detection:**
   - Banned words list configurable in settings (`settings.reviews.bannedWords`).
   - If banned words are detected in the title or comment, status is automatically held to `PENDING` with reasons logged in `bannedWordsDetected`.
   - Respects `settings.reviews.moderationMode` (`AUTO` publishes as `VISIBLE`, `HOLD` holds all new reviews to `PENDING`).
4. **Dynamic Rating Recalculation:**
   - Product aggregate ratings (`rating: { avg, count, breakdown: { 1, 2, 3, 4, 5 } }`) only count `VISIBLE` reviews.
   - Automatically recalculated on every review creation, status update (hide/show), deletion, and bulk moderation action.
5. **Helpfulness Upvotes & Abuse Reporting:**
   - Atomic, user-isolated upvote tracking (`helpfulUsers`, `helpfulCount`).
   - User-isolated reporting (`reportedUsers`, `reportedCount`).
6. **Public Storefront Safe Serializer:**
   - Masks reviewer identity for customer privacy on public storefront (e.g. `Priya S.` or `Verified Buyer`).
   - Exposes rating breakdown and fit feedback percentages (`runsSmallPercent`, `trueToSizePercent`, `runsLargePercent`).

## Endpoints
### Storefront & Customer
- `GET /api/v1/store/products/:slug/reviews`: Public storefront reviews with fit feedback summary and rating breakdown.
- `POST /api/v1/reviews`: Verified buyer submits review.
- `GET /api/v1/reviews/me`: Customer views their submitted reviews.
- `PATCH /api/v1/reviews/:id`: Customer updates their review (re-triggers banned word check and rating recalculation).
- `DELETE /api/v1/reviews/:id`: Customer deletes their review (triggers rating recalculation).
- `POST /api/v1/reviews/:id/helpful`: Upvote a review as helpful.
- `POST /api/v1/reviews/:id/report`: Report a review for moderation.

### Admin CRM Moderation (`reviews.manage`)
- `GET /api/v1/admin/reviews`: List reviews with filters (`status`, `rating`, `reported`, `search`, `productId`).
- `PATCH /api/v1/admin/reviews/:id/status`: Hide, approve, or hold a review with reason (recalculates aggregates).
- `POST /api/v1/admin/reviews/:id/reply`: Staff official concierge reply (`adminReply: { text, by, at }`).
- `DELETE /api/v1/admin/reviews/:id`: Staff deletes inappropriate review (recalculates aggregates).
- `POST /api/v1/admin/reviews/bulk-status`: Bulk hide/approve multiple reviews (recalculates aggregates).

