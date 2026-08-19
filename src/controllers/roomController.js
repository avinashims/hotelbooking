const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const cacheService = require('../services/cacheService');
const { keys, patterns } = require('../utils/cacheKeys');
const { getAvailability } = require('../services/availabilityService');
const config = require('../config');
const { sameId } = require('../models/helpers');

const listRooms = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByPk(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');

  const { data, cached } = await cacheService.getOrSet(
    keys.hotelRooms(hotel.id),
    config.cacheTtl.hotel,
    async () => Room.findAll({ where: { hotelId: hotel.id, isActive: true } })
  );

  res.set('X-Cache', cached ? 'HIT' : 'MISS');
  res.json({ success: true, cached, data });
});

const getRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByPk(req.params.id, { include: [{ model: Hotel, as: 'hotelRef' }] });
  if (!room) throw new ApiError(404, 'Room not found');
  res.json({ success: true, data: room });
});

const createRoom = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByPk(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  if (req.user?.role === 'partner' && !sameId(hotel.ownerId, req.user.id)) {
    throw new ApiError(403, 'You can only add rooms to your own property');
  }

  const room = await Room.create({ ...req.body, hotelId: hotel.id });
  await cacheService.del(keys.hotelRooms(hotel.id));
  await cacheService.del(keys.hotel(hotel.id));
  res.status(201).json({ success: true, data: room });
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByPk(req.params.id);
  if (!room) throw new ApiError(404, 'Room not found');
  await room.update(req.body);
  await cacheService.del(keys.hotelRooms(room.hotelId));
  await cacheService.del(keys.hotel(room.hotelId));
  await cacheService.delByPattern(patterns.roomAvailability(room.id));
  res.json({ success: true, data: room });
});

const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByPk(req.params.id);
  if (!room) throw new ApiError(404, 'Room not found');
  room.isActive = false;
  await room.save();
  await cacheService.del(keys.hotelRooms(room.hotelId));
  await cacheService.del(keys.hotel(room.hotelId));
  res.json({ success: true, message: 'Room deactivated' });
});

const checkAvailability = asyncHandler(async (req, res) => {
  const { checkIn, checkOut } = req.query;
  const room = await Room.findByPk(req.params.id);
  if (!room || !room.isActive) throw new ApiError(404, 'Room not found');

  const cacheKey = keys.availability(room.id, checkIn, checkOut);
  const { data, cached } = await cacheService.getOrSet(
    cacheKey,
    config.cacheTtl.availability,
    () => getAvailability(room, checkIn, checkOut)
  );

  res.set('X-Cache', cached ? 'HIT' : 'MISS');
  res.json({ success: true, cached, data });
});

module.exports = {
  listRooms,
  getRoom,
  createRoom,
  updateRoom,
  deleteRoom,
  checkAvailability,
};
