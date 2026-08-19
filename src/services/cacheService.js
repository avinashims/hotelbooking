const { getRedis, isRedisReady } = require('../config/redis');

async function get(key) {
  if (!isRedisReady()) return null;
  try {
    const raw = await getRedis().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error('Cache get failed:', err.message);
    return null;
  }
}

async function set(key, value, ttlSeconds) {
  if (!isRedisReady()) return;
  try {
    const payload = JSON.stringify(value);
    if (ttlSeconds) {
      await getRedis().set(key, payload, 'EX', ttlSeconds);
    } else {
      await getRedis().set(key, payload);
    }
  } catch (err) {
    console.error('Cache set failed:', err.message);
  }
}

async function del(key) {
  if (!isRedisReady()) return;
  await getRedis().del(key);
}

async function delByPattern(pattern) {
  if (!isRedisReady()) return;
  const redis = getRedis();
  const stream = redis.scanStream({ match: pattern, count: 100 });
  const keys = [];

  await new Promise((resolve, reject) => {
    stream.on('data', (batch) => keys.push(...batch));
    stream.on('end', resolve);
    stream.on('error', reject);
  });

  if (keys.length) await redis.del(...keys);
}

async function getOrSet(key, ttlSeconds, fetcher) {
  const cached = await get(key);
  if (cached !== null) return { data: cached, cached: true };

  const data = await fetcher();
  await set(key, data, ttlSeconds);
  return { data, cached: false };
}

module.exports = { get, set, del, delByPattern, getOrSet };
