const asyncHandler = require('../utils/asyncHandler');
const searchService = require('../services/searchService');
const { applyCoupon } = require('../services/couponService');
const Hotel = require('../models/Hotel');
const ApiError = require('../utils/ApiError');

const suggest = asyncHandler(async (req, res) => {
  const data = await searchService.suggest(req.query.q || '');
  res.json({ success: true, data });
});

const searchHotels = asyncHandler(async (req, res) => {
  const result = await searchService.searchHotels(req.query, req.user);
  res.json({ success: true, ...result });
});

const validateCoupon = asyncHandler(async (req, res) => {
  const { code, hotelId, amount } = req.body;
  const hotel = hotelId ? await Hotel.findByPk(hotelId) : null;
  if (hotelId && !hotel) throw new ApiError(404, 'Hotel not found');
  const result = await applyCoupon({
    code,
    amount: Number(amount) || 0,
    hotel,
    user: req.user,
  });
  res.json({
    success: true,
    data: {
      code: result.coupon.code,
      title: result.coupon.title,
      couponDiscount: result.couponDiscount,
    },
  });
});

module.exports = { suggest, searchHotels, validateCoupon };
