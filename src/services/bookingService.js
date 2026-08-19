const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const User = require('../models/User');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const { nightsBetween, toDateOnly, generateCode } = require('../utils/dates');
const { getBookedCount } = require('./availabilityService');
const cacheService = require('./cacheService');
const { patterns } = require('../utils/cacheKeys');
const config = require('../config');
const { enqueue } = require('../jobs/queues');
const paymentService = require('./paymentService');
const { quoteStay, cancellationRefundPercent } = require('./pricingService');
const { applyCoupon, incrementCouponUse } = require('./couponService');
const { creditWizardCashback } = require('./walletService');

function invoiceNumber() {
  return `INV-${Date.now().toString(36).toUpperCase()}`;
}

async function withStay(booking) {
  return booking.reload({
    include: [
      { model: Hotel, as: 'hotel' },
      { model: Room, as: 'room' },
      { model: User, as: 'user' },
    ],
  });
}

async function createBooking({
  userId,
  roomId,
  checkIn,
  checkOut,
  guests,
  roomsBooked = 1,
  notes,
  stayType = 'overnight',
  hours = 0,
  paymentMethod = 'prepaid',
  couponCode,
  guestsInfo,
  gstInvoice,
  specialRequests,
}) {
  const user = await User.findByPk(userId);
  const start = toDateOnly(checkIn);
  const today = toDateOnly(new Date());
  if (start < today) {
    throw new ApiError(400, 'Check-in cannot be in the past');
  }

  const room = await Room.findByPk(roomId);
  if (!room || !room.isActive) throw new ApiError(404, 'Room not found');

  const hotel = await Hotel.findByPk(room.hotelId);
  if (!hotel || !hotel.isActive) throw new ApiError(404, 'Hotel is not available');

  let nights = 0;
  let end = checkOut ? toDateOnly(checkOut) : start;
  if (stayType === 'hourly') {
    if (!room.hourlyAvailable) throw new ApiError(400, 'Hourly stay is not available on this room');
    hours = Math.max(Number(hours) || room.minHours || 3, room.minHours || 3);
    end = new Date(new Date(checkIn).getTime() + hours * 60 * 60 * 1000);
  } else {
    nights = nightsBetween(checkIn, checkOut);
    if (nights < 1) throw new ApiError(400, 'Check-out must be after check-in');
  }

  if (guests > room.maxGuests * roomsBooked) {
    throw new ApiError(400, `This booking supports at most ${room.maxGuests * roomsBooked} guests`);
  }

  const booked = await getBookedCount(room.id, stayType === 'hourly' ? new Date(checkIn) : start, end, {
    dateOnly: stayType !== 'hourly',
  });
  if (booked + roomsBooked > room.quantity) {
    throw new ApiError(409, 'Not enough rooms available for those dates');
  }

  if (paymentMethod === 'pay_at_hotel' && !hotel.payAtHotel) {
    throw new ApiError(400, 'Pay at hotel is not available for this property');
  }

  const baseQuote = quoteStay({ room, hotel, user, nights, hours, stayType, guests, roomsBooked });
  const { couponDiscount, coupon } = await applyCoupon({
    code: couponCode,
    amount: baseQuote.roomFare + baseQuote.extraGuest,
    hotel,
    user,
  });
  const quote = quoteStay({
    room,
    hotel,
    user,
    nights,
    hours,
    stayType,
    guests,
    roomsBooked,
    couponDiscount,
  });

  const payLater = paymentMethod === 'pay_at_hotel';
  const holdExpiresAt = payLater ? null : new Date(Date.now() + config.bookingHoldMinutes * 60 * 1000);

  const booking = await Booking.create({
    confirmationCode: generateCode('OYO'),
    invoiceNumber: invoiceNumber(),
    userId,
    hotelId: hotel.id,
    roomId: room.id,
    checkIn: stayType === 'hourly' ? new Date(checkIn) : start,
    checkOut: end,
    stayType,
    hours: stayType === 'hourly' ? hours : 0,
    guests,
    roomsBooked,
    nights,
    guestsInfo: guestsInfo || [{ name: user.name, phone: user.phone, email: user.email }],
    gstInvoice: gstInvoice || null,
    couponCode: coupon?.code,
    priceBreakdown: {
      roomFare: quote.roomFare,
      extraGuest: quote.extraGuest,
      discount: quote.discount,
      couponDiscount: quote.couponDiscount,
      wizardDiscount: quote.wizardDiscount,
      taxes: quote.taxes,
      gstPercent: quote.gstPercent,
      total: quote.total,
    },
    totalPrice: quote.total,
    paymentMethod,
    status: payLater ? 'confirmed' : 'pending',
    paymentStatus: 'unpaid',
    holdExpiresAt,
    specialRequests: specialRequests || '',
    notes,
  });

  await cacheService.delByPattern(patterns.roomAvailability(room.id));
  await incrementCouponUse(coupon?.code);

  if (!payLater) {
    await enqueue(
      'expire-hold',
      { bookingId: booking.id },
      { delay: config.bookingHoldMinutes * 60 * 1000, jobId: `expire-${booking.id}` }
    );
  }

  await enqueue('notify', {
    bookingId: booking.id,
    type: payLater ? 'pay_at_hotel_confirmed' : 'hold_created',
  });

  if (payLater) {
    await withStay(booking);
    return { booking, checkout: null };
  }

  try {
    const checkout = await paymentService.createOrder(booking, user);
    await withStay(booking);
    return { booking, checkout };
  } catch (err) {
    await booking.destroy();
    throw err;
  }
}

async function createCheckout(booking, user) {
  if (booking.paymentMethod === 'pay_at_hotel') {
    throw new ApiError(400, 'This booking is pay-at-hotel');
  }
  if (booking.status !== 'pending' || booking.paymentStatus === 'paid') {
    throw new ApiError(400, 'This booking cannot be paid');
  }
  if (booking.holdExpiresAt && booking.holdExpiresAt < new Date()) {
    throw new ApiError(410, 'Booking hold has expired');
  }
  return paymentService.createOrder(booking, user);
}

async function confirmBooking(booking, { asAdmin = false } = {}) {
  if (booking.status === 'confirmed') return booking;
  if (booking.status !== 'pending') {
    throw new ApiError(400, `Cannot confirm a ${booking.status} booking`);
  }
  if (!asAdmin && booking.holdExpiresAt && booking.holdExpiresAt < new Date()) {
    booking.status = 'expired';
    await booking.save();
    throw new ApiError(410, 'Booking hold has expired');
  }

  booking.status = 'confirmed';
  booking.paymentStatus = 'paid';
  booking.holdExpiresAt = null;
  await booking.save();
  await creditWizardCashback(booking.userId, booking.totalPrice);
  await enqueue('notify', { bookingId: booking.id, type: 'confirmed' });
  return booking;
}

async function cancelBooking(booking) {
  if (['cancelled', 'expired', 'completed'].includes(booking.status)) {
    throw new ApiError(400, `Cannot cancel a ${booking.status} booking`);
  }

  const hotel = await Hotel.findByPk(booking.hotelId);
  const refundPercent = cancellationRefundPercent(hotel, booking.checkIn);
  const refundAmount = Math.round(((booking.totalPrice || 0) * refundPercent) / 100);
  const wasPaid = booking.paymentStatus === 'paid' && booking.payment?.paymentId;

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  booking.cancellation = {
    refundPercent,
    refundAmount,
    refundAmountPaise: Math.round(refundAmount * 100),
  };
  await booking.save();

  await cacheService.delByPattern(patterns.roomAvailability(booking.roomId));
  await enqueue('notify', { bookingId: booking.id, type: 'cancelled' });

  if (wasPaid && refundAmount > 0) {
    await enqueue('refund', {
      bookingId: booking.id,
      paymentId: booking.payment.paymentId,
      reason: 'Booking cancelled',
    });
  }

  return booking;
}

async function buildInvoice(booking) {
  await withStay(booking);
  return {
    invoiceNumber: booking.invoiceNumber || booking.confirmationCode,
    confirmationCode: booking.confirmationCode,
    issuedAt: booking.createdAt,
    hotel: {
      name: booking.hotel?.name,
      address: booking.hotel?.address,
      city: booking.hotel?.city,
    },
    guest: {
      name: booking.user?.name,
      email: booking.user?.email,
      phone: booking.user?.phone,
    },
    gstInvoice: booking.gstInvoice,
    stay: {
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      stayType: booking.stayType,
      roomsBooked: booking.roomsBooked,
      guests: booking.guests,
      room: booking.room?.name,
    },
    priceBreakdown: booking.priceBreakdown,
    total: booking.totalPrice,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
    status: booking.status,
  };
}

module.exports = {
  createBooking,
  createCheckout,
  confirmBooking,
  cancelBooking,
  buildInvoice,
};
