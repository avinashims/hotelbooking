const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const paymentService = require('../services/paymentService');
const config = require('../config');

const getConfig = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      keyId: config.razorpay.keyId,
      currency: config.razorpay.currency,
      configured: paymentService.isConfigured(),
    },
  });
});

const verifyPayment = asyncHandler(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const booking = await Booking.findByPk(bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');

  const isOwner = String(booking.userId) === String(req.user.id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed to pay for this booking');
  }

  const paid = await paymentService.verifyCheckout({
    booking,
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  res.json({
    success: true,
    message: 'Payment verified and booking confirmed',
    data: paid,
  });
});

const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
  const result = await paymentService.handleWebhook(rawBody, signature);
  res.json({ success: true, ...result });
});

module.exports = { getConfig, verifyPayment, handleWebhook };
