require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://hotel:hotel@127.0.0.1:5432/hotelbooking',
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  bookingHoldMinutes: Number(process.env.BOOKING_HOLD_MINUTES) || 15,
  cacheTtl: {
    hotels: Number(process.env.CACHE_TTL_HOTELS) || 60,
    hotel: Number(process.env.CACHE_TTL_HOTEL) || 300,
    availability: Number(process.env.CACHE_TTL_AVAILABILITY) || 30,
  },
  runWorkers: process.env.RUN_WORKERS !== 'false',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    currency: process.env.RAZORPAY_CURRENCY || 'INR',
  },
};
