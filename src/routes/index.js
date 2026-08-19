const express = require('express');
const { sequelize } = require('../config/db');
const { isRedisReady } = require('../config/redis');
const { isConfigured: isRazorpayConfigured } = require('../config/razorpay');
const authRoutes = require('./auth');
const hotelRoutes = require('./hotels');
const roomRoutes = require('./rooms');
const bookingRoutes = require('./bookings');
const paymentRoutes = require('./payments');
const catalogRoutes = require('./catalog');
const wishlistRoutes = require('./wishlist');
const partnerRoutes = require('./partner');

const router = express.Router();

router.get('/health', async (req, res) => {
  let postgres = 'disconnected';
  try {
    await sequelize.authenticate();
    postgres = 'connected';
  } catch {
    postgres = 'disconnected';
  }
  res.json({
    success: true,
    status: 'ok',
    postgres,
    redis: isRedisReady() ? 'connected' : 'disconnected',
    razorpay: isRazorpayConfigured() ? 'configured' : 'missing_keys',
    time: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/', catalogRoutes);
router.use('/hotels', hotelRoutes);
router.use('/rooms', roomRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/partner', partnerRoutes);

module.exports = router;
