const express = require('express');
const wishlistController = require('./wishlist.controller');
const authenticate = require('../../core/middleware/authenticate');
const { TOKEN_AUDIENCE } = require('@younora/shared-constants');

const wishlistRouter = express.Router();

// Guest account support disabled - commented out:
// function authenticateCustomerOrGuest(req, res, next) {
//   const authHeader = req.headers.authorization;
//   const guestToken = req.headers['x-guest-token'] || req.query.guestToken || req.body?.guestToken;
//   if (authHeader && authHeader.startsWith('Bearer ')) {
//     return authenticate(TOKEN_AUDIENCE.CUSTOMER)(req, res, next);
//   }
//   if (guestToken) {
//     return next();
//   }
//   return next(
//     new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication token required')
//   );
// }
// wishlistRouter.use(authenticateCustomerOrGuest);

// Wishlist strictly requires customer authentication; guest wishlist is disabled
wishlistRouter.use(authenticate(TOKEN_AUDIENCE.CUSTOMER));

wishlistRouter.get('/', (req, res, next) => wishlistController.getWishlist(req, res, next));
wishlistRouter.get('/check/:productId', (req, res, next) =>
  wishlistController.checkInWishlist(req, res, next)
);
// Merging requires customer authentication
wishlistRouter.post(
  '/merge',
  authenticate(TOKEN_AUDIENCE.CUSTOMER),
  (req, res, next) => wishlistController.mergeWishlist(req, res, next)
);
wishlistRouter.post('/:productId', (req, res, next) =>
  wishlistController.addToWishlist(req, res, next)
);
wishlistRouter.delete('/:productId', (req, res, next) =>
  wishlistController.removeFromWishlist(req, res, next)
);

module.exports = wishlistRouter;

