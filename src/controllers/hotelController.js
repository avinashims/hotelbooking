const { Op } = require('sequelize');
const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const cacheService = require('../services/cacheService');
const { patterns } = require('../utils/cacheKeys');
const { getAvailability } = require('../services/availabilityService');
const { quoteStay } = require('../services/pricingService');
const { nightsBetween } = require('../utils/dates');
const { sameId } = require('../models/helpers');

const listHotels = asyncHandler(async (req, res) => {
  const searchService = require('../services/searchService');
  const result = await searchService.searchHotels(req.query, req.user);
  res.json({ success: true, ...result });
});

const getHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByPk(req.params.id);
  if (!hotel) throw new ApiError(404, 'Hotel not found');

  const { checkIn, checkOut, guests = 1, rooms: roomsBooked = 1, stayType = 'overnight', hours } = req.query;
  const rooms = await Room.findAll({ where: { hotelId: hotel.id, isActive: true } });
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 1;

  const roomsWithPrice = [];
  for (const room of rooms) {
    let availability = null;
    if (checkIn && checkOut) {
      availability = await getAvailability(room, checkIn, checkOut);
    }
    const quote = quoteStay({
      room,
      hotel,
      user: req.user,
      nights: stayType === 'hourly' ? 0 : nights,
      hours: Number(hours) || 0,
      stayType,
      guests: Number(guests) || 1,
      roomsBooked: Number(roomsBooked) || 1,
    });
    roomsWithPrice.push({ ...room.toJSON(), availability, pricing: quote });
  }

  const similar = await Hotel.findAll({
    where: {
      id: { [Op.ne]: hotel.id },
      isActive: true,
      [Op.or]: [{ city: hotel.city }, { collection: hotel.collection }],
    },
    attributes: ['id', 'name', 'city', 'locality', 'collection', 'images', 'ratingAvg', 'starRating'],
    limit: 6,
  });

  res.json({
    success: true,
    data: {
      ...hotel.toJSON(),
      wishlisted: Boolean((req.user?.wishlist || []).some((id) => sameId(id, hotel.id))),
      rooms: roomsWithPrice,
      similar,
    },
  });
});

const createHotel = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (req.user.role === 'partner') payload.ownerId = req.user.id;
  const hotel = await Hotel.create(payload);
  await cacheService.delByPattern(patterns.allHotels);
  res.status(201).json({ success: true, data: hotel });
});

const updateHotel = asyncHandler(async (req, res) => {
  const where = { id: req.params.id };
  if (req.user.role === 'partner') where.ownerId = req.user.id;
  const hotel = await Hotel.findOne({ where });
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  await hotel.update(req.body);
  await cacheService.delByPattern(patterns.hotel(hotel.id));
  await cacheService.delByPattern(patterns.allHotels);
  res.json({ success: true, data: hotel });
});

const deleteHotel = asyncHandler(async (req, res) => {
  const where = { id: req.params.id };
  if (req.user.role === 'partner') where.ownerId = req.user.id;
  const hotel = await Hotel.findOne({ where });
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  hotel.isActive = false;
  await hotel.save();
  await cacheService.delByPattern(patterns.hotel(hotel.id));
  await cacheService.delByPattern(patterns.allHotels);
  res.json({ success: true, message: 'Hotel deactivated' });
});

module.exports = { listHotels, getHotel, createHotel, updateHotel, deleteHotel };
