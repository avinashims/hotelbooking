const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');
const {
  createBooking,
  myBookings,
  getBooking,
  confirmBooking,
  cancelBooking,
  listAllBookings,
  createCheckout,
  getInvoice,
} = require('../controllers/bookingController');

const router = express.Router();

router.use(protect);

router.get('/admin', restrictTo('admin'), listAllBookings);
router.get('/', myBookings);
router.get('/:id/invoice', getInvoice);
router.get('/:id', getBooking);

router.post(
  '/',
  [
    body('roomId').notEmpty().withMessage('roomId is required'),
    body('checkIn').isISO8601().withMessage('checkIn must be a date'),
    body('checkOut').custom((value, { req }) => {
      if (req.body.stayType === 'hourly') return true;
      if (!value) throw new Error('checkOut is required');
      return true;
    }),
    body('guests').isInt({ min: 1 }),
    body('roomsBooked').optional().isInt({ min: 1 }),
    body('paymentMethod').optional().isIn(['prepaid', 'pay_at_hotel']),
    body('stayType').optional().isIn(['overnight', 'hourly']),
    body('couponCode').optional().isString(),
  ],
  validate,
  createBooking
);

router.post('/:id/pay', createCheckout);
router.post('/:id/confirm', restrictTo('admin'), confirmBooking);
router.post('/:id/cancel', cancelBooking);

module.exports = router;
