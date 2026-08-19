const { Op } = require('sequelize');
const Booking = require('../models/Booking');
const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const bookingService = require('../services/bookingService');
const { sameId } = require('../models/helpers');

const stayInclude = [
  { model: Hotel, as: 'hotel' },
  { model: Room, as: 'room' },
  { model: User, as: 'user' },
];

function assertOwner(booking, user) {
  return sameId(booking.userId, user.id) || user.role === 'admin';
}

const createBooking = asyncHandler(async (req, res) => {
  const {
    roomId,
    checkIn,
    checkOut,
    guests,
    roomsBooked,
    notes,
    stayType,
    hours,
    paymentMethod,
    couponCode,
    guestsInfo,
    gstInvoice,
    specialRequests,
  } = req.body;
  const { booking, checkout } = await bookingService.createBooking({
    userId: req.user.id,
    roomId,
    checkIn,
    checkOut,
    guests,
    roomsBooked,
    notes,
    stayType,
    hours,
    paymentMethod,
    couponCode,
    guestsInfo,
    gstInvoice,
    specialRequests,
  });
  const payLater = booking.paymentMethod === 'pay_at_hotel';
  res.status(201).json({
    success: true,
    message: payLater
      ? 'Booking confirmed. Pay at hotel during check-in.'
      : `Booking held for ${process.env.BOOKING_HOLD_MINUTES || 15} minutes. Complete Razorpay payment to confirm.`,
    data: booking,
    checkout,
  });
});

const createCheckout = asyncHandler(async (req, res) => {
  const booking = await Booking.findByPk(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!assertOwner(booking, req.user)) throw new ApiError(403, 'Not allowed to pay for this booking');
  const checkout = await bookingService.createCheckout(booking, req.user);
  res.json({ success: true, data: booking, checkout });
});

const myBookings = asyncHandler(async (req, res) => {
  const { tab } = req.query;
  const where = { userId: req.user.id };
  if (tab === 'upcoming') where.status = { [Op.in]: ['pending', 'confirmed'] };
  if (tab === 'completed') where.status = 'completed';
  if (tab === 'cancelled') where.status = { [Op.in]: ['cancelled', 'expired'] };

  const bookings = await Booking.findAll({
    where,
    include: [
      { model: Hotel, as: 'hotel', attributes: ['id', 'name', 'city', 'locality', 'images', 'collection'] },
      { model: Room, as: 'room', attributes: ['id', 'name', 'type', 'pricePerNight'] },
    ],
    order: [['createdAt', 'DESC']],
  });
  res.json({ success: true, data: bookings });
});

const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findByPk(req.params.id, { include: stayInclude });
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!assertOwner(booking, req.user)) throw new ApiError(403, 'Not allowed to view this booking');
  res.json({ success: true, data: booking });
});

const confirmBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findByPk(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!assertOwner(booking, req.user)) throw new ApiError(403, 'Not allowed to confirm this booking');
  const confirmed = await bookingService.confirmBooking(booking, { asAdmin: req.user.role === 'admin' });
  res.json({ success: true, data: confirmed });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findByPk(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!assertOwner(booking, req.user)) throw new ApiError(403, 'Not allowed to cancel this booking');
  const cancelled = await bookingService.cancelBooking(booking);
  res.json({ success: true, data: cancelled });
});

const getInvoice = asyncHandler(async (req, res) => {
  const booking = await Booking.findByPk(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!assertOwner(booking, req.user)) throw new ApiError(403, 'Not allowed to view this invoice');
  const invoice = await bookingService.buildInvoice(booking);
  res.json({ success: true, data: invoice });
});

const listAllBookings = asyncHandler(async (req, res) => {
  const { status, hotelId } = req.query;
  const where = {};
  if (status) where.status = status;
  if (hotelId) where.hotelId = hotelId;

  const bookings = await Booking.findAll({
    where,
    include: [
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
      { model: Hotel, as: 'hotel', attributes: ['id', 'name', 'city'] },
      { model: Room, as: 'room', attributes: ['id', 'name', 'type'] },
    ],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });

  res.json({ success: true, data: bookings });
});

module.exports = {
  createBooking,
  myBookings,
  getBooking,
  confirmBooking,
  cancelBooking,
  listAllBookings,
  createCheckout,
  getInvoice,
};
