const Redis = require('ioredis');
const config = require('./index');

let redis;
let connected = false;

function createRedis(extra = {}) {
  return new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    ...extra,
  });
}

function connectRedis() {
  if (redis) return redis;

  redis = createRedis();

  redis.on('connect', () => {
    connected = true;
    console.log('Redis connected');
  });

  redis.on('error', (err) => {
    connected = false;
    console.error('Redis error:', err.message);
  });

  redis.on('close', () => {
    connected = false;
  });

  return redis;
}

function getRedis() {
  if (!redis) connectRedis();
  return redis;
}

function isRedisReady() {
  return connected && redis && redis.status === 'ready';
}

async function disconnectRedis() {
  if (redis) {
    await redis.quit();
    redis = undefined;
    connected = false;
  }
}

module.exports = {
  connectRedis,
  getRedis,
  createRedis,
  isRedisReady,
  disconnectRedis,
};
