const Review = require('../models/Review');
const Booking = require('../models/Booking');
const Hotel = require('../models/Hotel');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const cacheService = require('../services/cacheService');
const { patterns } = require('../utils/cacheKeys');
const { sameId } = require('../models/helpers');
const { fn, col } = require('sequelize');

async function refreshHotelRating(hotelId) {
  const stats = await Review.findAll({
    attributes: [
      [fn('avg', col('rating')), 'ratingAvg'],
      [fn('count', col('id')), 'reviewCount'],
    ],
    where: { hotelId },
    raw: true,
  });
  const ratingAvg = stats[0]?.ratingAvg ? Number(Number(stats[0].ratingAvg).toFixed(2)) : 0;
  const reviewCount = Number(stats[0]?.reviewCount || 0);
  await Hotel.update({ ratingAvg, reviewCount }, { where: { id: hotelId } });
  await cacheService.delByPattern(patterns.hotel(String(hotelId)));
  await cacheService.delByPattern(patterns.allHotels);
}

const listReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.findAll({
    where: { hotelId: req.params.hotelId },
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    order: [['createdAt', 'DESC']],
  });
  res.json({ success: true, data: reviews });
});

const createReview = asyncHandler(async (req, res) => {
  const { bookingId, rating, comment, ratings, images } = req.body;
  const booking = await Booking.findByPk(bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!sameId(booking.userId, req.user.id)) {
    throw new ApiError(403, 'You can only review your own stay');
  }
  if (!sameId(booking.hotelId, req.params.hotelId)) {
    throw new ApiError(400, 'Booking does not belong to this hotel');
  }
  if (!['completed', 'confirmed'].includes(booking.status)) {
    throw new ApiError(400, 'You can review after a confirmed stay');
  }

  const review = await Review.create({
    userId: req.user.id,
    hotelId: booking.hotelId,
    bookingId: booking.id,
    rating,
    ratings,
    comment,
    images,
  });

  await refreshHotelRating(booking.hotelId);
  res.status(201).json({ success: true, data: review });
});

module.exports = { listReviews, createReview };
