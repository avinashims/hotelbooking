const { fn, col, where, Op } = require('sequelize');
const crypto = require('crypto');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const config = require('../config');
const { getRazorpay, isConfigured } = require('../config/razorpay');
const { enqueue } = require('../jobs/queues');
const { creditWizardCashback } = require('./walletService');

function toPaise(amount) {
  return Math.round(Number(amount) * 100);
}

function checkoutPayload(booking, user) {
  return {
    keyId: config.razorpay.keyId,
    orderId: booking.payment.orderId,
    amount: booking.payment.amountPaise,
    currency: booking.payment.currency || config.razorpay.currency,
    name: 'Hotel Booking',
    description: `Stay ${booking.confirmationCode}`,
    prefill: {
      name: user?.name || '',
      email: user?.email || '',
      contact: user?.phone || '',
    },
    notes: {
      bookingId: booking.id,
      confirmationCode: booking.confirmationCode,
    },
  };
}

async function createOrder(booking, user) {
  if (booking.payment?.orderId && booking.status === 'pending' && booking.paymentStatus !== 'paid') {
    return checkoutPayload(booking, user);
  }

  const amountPaise = toPaise(booking.totalPrice);
  if (amountPaise < 100) {
    throw new ApiError(400, 'Razorpay minimum amount is ₹1.00');
  }

  let order;
  try {
    order = await getRazorpay().orders.create({
      amount: amountPaise,
      currency: config.razorpay.currency,
      receipt: booking.confirmationCode.slice(0, 40),
      notes: {
        bookingId: booking.id,
        confirmationCode: booking.confirmationCode,
      },
    });
  } catch (err) {
    throw new ApiError(502, err.error?.description || err.message || 'Failed to create Razorpay order');
  }

  booking.payment = {
    provider: 'razorpay',
    orderId: order.id,
    amountPaise,
    currency: order.currency,
    status: 'created',
  };
  await booking.save();

  return checkoutPayload(booking, user);
}

function assertValidSignature(orderId, paymentId, signature) {
  const expected = crypto
    .createHmac('sha256', config.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(signature || '');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new ApiError(400, 'Invalid Razorpay payment signature');
  }
}

async function markPaid(booking, { paymentId, signature }) {
  if (booking.status === 'confirmed' && booking.paymentStatus === 'paid') {
    return booking;
  }

  if (booking.status !== 'pending') {
    if (paymentId) {
      await enqueue('refund', {
        bookingId: booking.id,
        paymentId,
        reason: `Booking already ${booking.status}`,
      });
    }
    throw new ApiError(409, 'Booking is no longer payable; a refund will be issued if payment was taken');
  }

  booking.status = 'confirmed';
  booking.paymentStatus = 'paid';
  booking.holdExpiresAt = null;
  booking.payment = {
    ...(booking.payment || {}),
    provider: 'razorpay',
    paymentId,
    signature,
    status: 'captured',
  };
  await booking.save();
  await creditWizardCashback(booking.userId, booking.totalPrice);

  await enqueue('notify', {
    bookingId: booking.id,
    type: 'payment_captured',
  });

  return booking;
}

async function verifyCheckout({ booking, orderId, paymentId, signature }) {
  if (!isConfigured()) {
    throw new ApiError(503, 'Razorpay is not configured');
  }
  if (booking.payment?.orderId && booking.payment.orderId !== orderId) {
    throw new ApiError(400, 'Payment order does not match this booking');
  }

  assertValidSignature(orderId, paymentId, signature);
  return markPaid(booking, { paymentId, signature });
}

function assertWebhookSignature(rawBody, signature) {
  if (!config.razorpay.webhookSecret) {
    throw new ApiError(503, 'RAZORPAY_WEBHOOK_SECRET is not configured');
  }
  const expected = crypto
    .createHmac('sha256', config.razorpay.webhookSecret)
    .update(rawBody)
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(signature || '');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new ApiError(400, 'Invalid Razorpay webhook signature');
  }
}

async function handleWebhook(rawBody, signature) {
  assertWebhookSignature(rawBody, signature);
  const event = JSON.parse(rawBody.toString());
  const type = event.event;
  const payment = event.payload?.payment?.entity;
  const refund = event.payload?.refund?.entity;

  if (type === 'payment.captured' && payment) {
    const booking = await Booking.findOne({
      where: where(fn('jsonb_extract_path_text', col('payment'), 'orderId'), payment.order_id),
    });
    if (!booking) return { handled: false, event: type };
    try {
      await markPaid(booking, { paymentId: payment.id });
    } catch (err) {
      if (err.statusCode === 409) {
        return { handled: true, event: type, refunded: true };
      }
      throw err;
    }
    return { handled: true, event: type, bookingId: booking.id };
  }

  if (type === 'payment.failed' && payment) {
    const booking = await Booking.findOne({
      where: where(fn('jsonb_extract_path_text', col('payment'), 'orderId'), payment.order_id),
    });
    if (!booking || booking.status !== 'pending') return { handled: false, event: type };
    booking.paymentStatus = 'failed';
    booking.payment = {
      ...(booking.payment || {}),
      paymentId: payment.id,
      status: 'failed',
    };
    await booking.save();
    return { handled: true, event: type, bookingId: booking.id };
  }

  if (type === 'refund.processed' && refund) {
    const booking = await Booking.findOne({
      where: {
        [Op.or]: [
          where(fn('jsonb_extract_path_text', col('payment'), 'paymentId'), refund.payment_id),
          where(fn('jsonb_extract_path_text', col('payment'), 'refundId'), refund.id),
        ],
      },
    });
    if (!booking) return { handled: false, event: type };
    booking.paymentStatus = 'refunded';
    booking.payment = {
      ...(booking.payment || {}),
      refundId: refund.id,
      status: 'refunded',
    };
    await booking.save();
    return { handled: true, event: type, bookingId: booking.id };
  }

  return { handled: false, event: type };
}

async function refundPayment(booking, reason = 'Booking cancelled') {
  const paymentId = booking.payment?.paymentId;
  if (!paymentId || booking.paymentStatus !== 'paid') {
    return null;
  }

  const amountPaise = booking.cancellation?.refundAmountPaise || booking.payment.amountPaise;
  if (!amountPaise) {
    booking.paymentStatus = 'refunded';
    booking.payment.status = 'refunded';
    await booking.save();
    return { id: 'zero-refund', amount: 0 };
  }

  let refund;
  try {
    refund = await getRazorpay().payments.refund(paymentId, {
      amount: amountPaise,
      notes: {
        bookingId: booking.id,
        reason,
      },
    });
  } catch (err) {
    throw new ApiError(502, err.error?.description || err.message || 'Failed to refund Razorpay payment');
  }

  booking.paymentStatus = 'refunded';
  booking.payment = { ...(booking.payment || {}), refundId: refund.id, status: 'refunded' };
  await booking.save();
  return refund;
}

module.exports = {
  toPaise,
  checkoutPayload,
  createOrder,
  verifyCheckout,
  handleWebhook,
  refundPayment,
  isConfigured,
};
