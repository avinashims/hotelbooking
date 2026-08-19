const { Op } = require('sequelize');
const Booking = require('../models/Booking');
const Hotel = require('../models/Hotel');
const User = require('../models/User');
const Room = require('../models/Room');
const cacheService = require('../services/cacheService');
const paymentService = require('../services/paymentService');
const { keys, patterns } = require('../utils/cacheKeys');
const config = require('../config');

async function expireStaleHolds(bookingId) {
  const where = {
    status: 'pending',
    paymentStatus: { [Op.ne]: 'paid' },
    holdExpiresAt: { [Op.lte]: new Date() },
  };
  if (bookingId) where.id = bookingId;

  const stale = await Booking.findAll({ where });
  for (const booking of stale) {
    booking.status = 'expired';
    await booking.save();
    await cacheService.delByPattern(patterns.roomAvailability(booking.roomId));
    console.log(`[job] expired hold ${booking.confirmationCode}`);
  }
  return stale.length;
}

async function completePastStays() {
  const [count] = await Booking.update(
    { status: 'completed' },
    {
      where: {
        status: 'confirmed',
        checkOut: { [Op.lte]: new Date() },
      },
    }
  );
  if (count) {
    console.log(`[job] completed ${count} past stays`);
  }
  return count;
}

async function notifyBooking({ bookingId, type }) {
  const booking = await Booking.findByPk(bookingId, {
    include: [
      { model: User, as: 'user' },
      { model: Hotel, as: 'hotel' },
      { model: Room, as: 'room' },
    ],
  });
  if (!booking) return;

  const email = booking.user?.email;
  console.log(
    `[job] notify ${type} -> ${email} | ${booking.confirmationCode} | ${booking.hotel?.name}`
  );
}

async function warmHotelCache() {
  const hotels = await Hotel.findAll({
    where: { isActive: true },
    order: [['ratingAvg', 'DESC']],
    limit: 20,
  });
  await cacheService.set(keys.hotelsList({ featured: true }), hotels, config.cacheTtl.hotels);
  for (const hotel of hotels) {
    await cacheService.set(keys.hotel(hotel.id), hotel, config.cacheTtl.hotel);
  }
  console.log(`[job] warmed cache for ${hotels.length} hotels`);
}

async function processRefund({ bookingId, reason }) {
  const booking = await Booking.findByPk(bookingId);
  if (!booking || booking.paymentStatus === 'refunded') return;
  const refund = await paymentService.refundPayment(booking, reason || 'Booking cancelled');
  if (refund) {
    console.log(`[job] refunded ${booking.confirmationCode} -> ${refund.id}`);
  }
}

module.exports = {
  expireStaleHolds,
  completePastStays,
  notifyBooking,
  warmHotelCache,
  processRefund,
};
