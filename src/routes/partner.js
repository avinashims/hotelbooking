const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');
const {
  myProperties,
  listProperty,
  updateProperty,
  myPropertyBookings,
  addRoom,
} = require('../controllers/partnerController');

const router = express.Router();
router.use(protect, restrictTo('partner', 'admin'));

router.get('/hotels', myProperties);
router.get('/bookings', myPropertyBookings);
router.post(
  '/hotels',
  [body('name').trim().notEmpty(), body('city').trim().notEmpty(), body('address').trim().notEmpty()],
  validate,
  listProperty
);
router.put('/hotels/:id', updateProperty);
router.post('/hotels/:hotelId/rooms', addRoom);

module.exports = router;
