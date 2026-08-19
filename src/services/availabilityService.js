const { Op, fn, col } = require('sequelize');
const Booking = require('../models/Booking');
const { toDateOnly } = require('../utils/dates');

const ACTIVE_STATUSES = ['pending', 'confirmed'];

async function getBookedCount(roomId, checkIn, checkOut, { dateOnly = true } = {}) {
  const start = dateOnly ? toDateOnly(checkIn) : new Date(checkIn);
  const end = dateOnly ? toDateOnly(checkOut) : new Date(checkOut);

  const result = await Booking.findAll({
    attributes: [[fn('coalesce', fn('sum', col('rooms_booked')), 0), 'booked']],
    where: {
      roomId,
      status: { [Op.in]: ACTIVE_STATUSES },
      checkIn: { [Op.lt]: end },
      checkOut: { [Op.gt]: start },
    },
    raw: true,
  });

  return Number(result[0]?.booked || 0);
}

async function getAvailability(room, checkIn, checkOut) {
  const booked = await getBookedCount(room.id, checkIn, checkOut);
  const remaining = Math.max(room.quantity - booked, 0);
  return {
    roomId: room.id,
    checkIn,
    checkOut,
    total: room.quantity,
    booked,
    remaining,
    available: remaining > 0,
  };
}

module.exports = { getBookedCount, getAvailability, ACTIVE_STATUSES };
