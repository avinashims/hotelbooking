const { Op } = require('sequelize');
const City = require('../models/City');
const Offer = require('../models/Offer');
const Hotel = require('../models/Hotel');
const Coupon = require('../models/Coupon');
const asyncHandler = require('../utils/asyncHandler');
const { COLLECTIONS, AMENITIES } = require('../constants/oyo');

const home = asyncHandler(async (req, res) => {
  const [cities, offers, featured, coupons] = await Promise.all([
    City.findAll({ where: { popular: true }, order: [['name', 'ASC']] }),
    Offer.findAll({
      where: {
        isActive: true,
        [Op.or]: [{ validTo: { [Op.gte]: new Date() } }, { validTo: null }],
      },
    }),
    Hotel.findAll({
      where: { isActive: true },
      order: [['popularityScore', 'DESC'], ['ratingAvg', 'DESC']],
      limit: 8,
    }),
    Coupon.findAll({
      where: { isActive: true },
      attributes: ['code', 'title', 'description', 'type', 'value'],
      limit: 10,
    }),
  ]);

  res.json({
    success: true,
    data: {
      headline: 'Over 174,000+ hotels and homes across 35+ countries',
      collections: COLLECTIONS,
      amenities: AMENITIES,
      cities,
      offers,
      featured,
      coupons,
    },
  });
});

const listCities = asyncHandler(async (req, res) => {
  const cities = await City.findAll({ order: [['name', 'ASC']] });
  res.json({ success: true, data: cities });
});

const getCity = asyncHandler(async (req, res) => {
  const city = await City.findOne({
    where: {
      [Op.or]: [{ slug: req.params.slug }, { name: { [Op.iLike]: req.params.slug } }],
    },
  });
  if (!city) {
    return res.status(404).json({ success: false, message: 'City not found' });
  }
  const hotels = await Hotel.findAll({
    where: { city: city.name, isActive: true },
    attributes: ['id', 'name', 'locality', 'collection', 'ratingAvg', 'starRating', 'images'],
    limit: 20,
  });
  res.json({ success: true, data: { ...city.toJSON(), hotels } });
});

const listCollections = asyncHandler(async (req, res) => {
  res.json({ success: true, data: COLLECTIONS });
});

const listOffers = asyncHandler(async (req, res) => {
  const offers = await Offer.findAll({ where: { isActive: true } });
  res.json({ success: true, data: offers });
});

module.exports = { home, listCities, getCity, listCollections, listOffers };
