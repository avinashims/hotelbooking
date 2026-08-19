const express = require('express');
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');
const {
  getRoom,
  updateRoom,
  deleteRoom,
  checkAvailability,
} = require('../controllers/roomController');

const router = express.Router();

router.get(
  '/:id/availability',
  [
    query('checkIn').isISO8601().withMessage('checkIn must be a date'),
    query('checkOut').isISO8601().withMessage('checkOut must be a date'),
  ],
  validate,
  checkAvailability
);

router.get('/:id', getRoom);
router.put('/:id', protect, restrictTo('admin'), updateRoom);
router.delete('/:id', protect, restrictTo('admin'), deleteRoom);

module.exports = router;
