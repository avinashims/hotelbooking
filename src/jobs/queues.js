const { Queue } = require('bullmq');
const { createRedis } = require('../config/redis');

const connection = createRedis();

const bookingQueue = new Queue('bookings', { connection });
const maintenanceQueue = new Queue('maintenance', { connection });

async function enqueue(name, data, opts) {
  try {
    return await bookingQueue.add(name, data, opts);
  } catch (err) {
    console.error(`Failed to enqueue ${name}:`, err.message);
    return null;
  }
}

async function scheduleRecurringJobs() {
  await maintenanceQueue.upsertJobScheduler(
    'complete-stays-hourly',
    { every: 60 * 60 * 1000 },
    { name: 'complete-stays', data: {} }
  );

  await maintenanceQueue.upsertJobScheduler(
    'expire-holds-minute',
    { every: 60 * 1000 },
    { name: 'expire-holds', data: {} }
  );

  await maintenanceQueue.upsertJobScheduler(
    'warm-hotel-cache-5m',
    { every: 5 * 60 * 1000 },
    { name: 'warm-hotel-cache', data: {} }
  );
}

module.exports = { bookingQueue, maintenanceQueue, scheduleRecurringJobs, enqueue };
