const { Worker } = require('bullmq');
const { createRedis } = require('../config/redis');
const { scheduleRecurringJobs } = require('./queues');
const {
  expireStaleHolds,
  completePastStays,
  notifyBooking,
  warmHotelCache,
  processRefund,
} = require('./processors');

function startWorkers() {
  const connection = createRedis();

  const bookingWorker = new Worker(
    'bookings',
    async (job) => {
      if (job.name === 'expire-hold') {
        await expireStaleHolds(job.data.bookingId);
      }
      if (job.name === 'notify') {
        await notifyBooking(job.data);
      }
      if (job.name === 'refund') {
        await processRefund(job.data);
      }
    },
    { connection }
  );

  const maintenanceWorker = new Worker(
    'maintenance',
    async (job) => {
      if (job.name === 'expire-holds') {
        await expireStaleHolds();
      }
      if (job.name === 'complete-stays') {
        await completePastStays();
      }
      if (job.name === 'warm-hotel-cache') {
        await warmHotelCache();
      }
    },
    { connection }
  );

  const onError = (label) => (err) => console.error(`[${label} worker]`, err.message);

  bookingWorker.on('failed', (job, err) => {
    console.error(`[bookings] job ${job?.name} failed:`, err.message);
  });
  maintenanceWorker.on('failed', (job, err) => {
    console.error(`[maintenance] job ${job?.name} failed:`, err.message);
  });
  bookingWorker.on('error', onError('bookings'));
  maintenanceWorker.on('error', onError('maintenance'));

  scheduleRecurringJobs().catch((err) => {
    console.error('Failed to schedule recurring jobs:', err.message);
  });

  console.log('Background workers started');
  return { bookingWorker, maintenanceWorker };
}

module.exports = { startWorkers };

if (require.main === module) {
  const { connectDb } = require('../config/db');
  const { connectRedis } = require('../config/redis');

  (async () => {
    await connectDb();
    connectRedis();
    startWorkers();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
