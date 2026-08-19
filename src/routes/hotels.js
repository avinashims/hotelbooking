const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, optionalAuth, restrictTo } = require('../middleware/auth');
const {
  listHotels,
  getHotel,
  createHotel,
  updateHotel,
  deleteHotel,
} = require('../controllers/hotelController');
const { listRooms, createRoom } = require('../controllers/roomController');
const { listReviews, createReview } = require('../controllers/reviewController');
const { toggleWishlist } = require('../controllers/userController');

const router = express.Router();

router.get('/', optionalAuth, listHotels);
router.get('/:id', optionalAuth, getHotel);
router.get('/:hotelId/rooms', listRooms);
router.get('/:hotelId/reviews', listReviews);
router.post('/:hotelId/wishlist', protect, toggleWishlist);

router.post(
  '/',
  protect,
  restrictTo('admin', 'partner'),
  [
    body('name').trim().notEmpty(),
    body('city').trim().notEmpty(),
    body('address').trim().notEmpty(),
  ],
  validate,
  createHotel
);

router.put('/:id', protect, restrictTo('admin', 'partner'), updateHotel);
router.delete('/:id', protect, restrictTo('admin', 'partner'), deleteHotel);

router.post(
  '/:hotelId/rooms',
  protect,
  restrictTo('admin', 'partner'),
  [
    body('name').trim().notEmpty(),
    body('pricePerNight').isFloat({ min: 0 }),
    body('maxGuests').isInt({ min: 1 }),
    body('quantity').optional().isInt({ min: 1 }),
  ],
  validate,
  createRoom
);

router.post(
  '/:hotelId/reviews',
  protect,
  [
    body('bookingId').notEmpty(),
    body('rating').isInt({ min: 1, max: 5 }),
  ],
  validate,
  createReview
);

module.exports = router;
