const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { optionalAuth, protect } = require('../middleware/auth');
const { home, listCities, getCity, listCollections, listOffers } = require('../controllers/homeController');
const { suggest, searchHotels, validateCoupon } = require('../controllers/searchController');

const router = express.Router();

router.get('/home', home);
router.get('/cities', listCities);
router.get('/cities/:slug', getCity);
router.get('/collections', listCollections);
router.get('/offers', listOffers);
router.get('/search/suggest', suggest);
router.get('/search', optionalAuth, searchHotels);
router.post(
  '/coupons/validate',
  protect,
  [body('code').notEmpty(), body('amount').optional().isFloat({ min: 0 })],
  validate,
  validateCoupon
);

module.exports = router;
