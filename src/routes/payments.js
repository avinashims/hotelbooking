const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { getConfig, verifyPayment } = require('../controllers/paymentController');

const router = express.Router();

router.get('/config', getConfig);

router.post(
  '/verify',
  protect,
  [
    body('bookingId').notEmpty().withMessage('bookingId is required'),
    body('razorpay_order_id').notEmpty().withMessage('razorpay_order_id is required'),
    body('razorpay_payment_id').notEmpty().withMessage('razorpay_payment_id is required'),
    body('razorpay_signature').notEmpty().withMessage('razorpay_signature is required'),
  ],
  validate,
  verifyPayment
);

module.exports = router;
