const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const cacheService = require('../services/cacheService');
const { patterns } = require('../utils/cacheKeys');
const { Op } = require('sequelize');

function ownerWhere(user) {
  if (user.role === 'admin') return {};
  return { ownerId: user.id };
}

const myProperties = asyncHandler(async (req, res) => {
  const hotels = await Hotel.findAll({ where: ownerWhere(req.user), order: [['createdAt', 'DESC']] });
  res.json({ success: true, data: hotels });
});

const listProperty = asyncHandler(async (req, res) => {
  const hotel = await Hotel.create({
    ...req.body,
    ownerId: req.user.id,
    isActive: true,
  });
  await cacheService.delByPattern(patterns.allHotels);
  res.status(201).json({
    success: true,
    message: 'Property listed. Start earning like an OYO partner.',
    data: hotel,
  });
});

const updateProperty = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findOne({ where: { id: req.params.id, ...ownerWhere(req.user) } });
  if (!hotel) throw new ApiError(404, 'Property not found');
  await hotel.update(req.body);
  await cacheService.delByPattern(patterns.allHotels);
  res.json({ success: true, data: hotel });
});

const myPropertyBookings = asyncHandler(async (req, res) => {
  const hotels = await Hotel.findAll({ where: ownerWhere(req.user), attributes: ['id'] });
  const bookings = await Booking.findAll({
    where: { hotelId: { [Op.in]: hotels.map((h) => h.id) } },
    include: [
      { model: User, as: 'user', attributes: ['id', 'name', 'email', 'phone'] },
      { model: Hotel, as: 'hotel', attributes: ['id', 'name', 'city'] },
      { model: Room, as: 'room', attributes: ['id', 'name', 'type'] },
    ],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });
  res.json({ success: true, data: bookings });
});

const addRoom = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findOne({ where: { id: req.params.hotelId, ...ownerWhere(req.user) } });
  if (!hotel) throw new ApiError(404, 'Property not found');
  const room = await Room.create({ ...req.body, hotelId: hotel.id });
  res.status(201).json({ success: true, data: room });
});

module.exports = { myProperties, listProperty, updateProperty, myPropertyBookings, addRoom };
