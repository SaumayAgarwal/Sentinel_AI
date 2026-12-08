const Redis = require('ioredis');
const { EventEmitter } = require('events');

const createRedisClient = (logger) => {
  if (process.env.NODE_ENV === 'production' && !process.env.REDIS_URL) {
    if (logger) logger.warn('REDIS_URL not set in production — Redis disabled (using in-memory + DB fallback).');
    const noop = new EventEmitter();
    noop.get = async () => null;
    noop.set = async () => 'OK';
    noop.del = async () => 0;
    noop.keys = async () => [];
    noop.lpush = async () => 0;
    noop.ltrim = async () => 'OK';
    noop.lrange = async () => [];
    noop.quit = async () => 'OK';
    return noop;
  }

  const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const useTls = redisUrl.startsWith('rediss://');
  let loggedError = false;

  const redis = new Redis(redisUrl, {
    ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
    retryStrategy(times) {
      if (times >= 10) {
        if (!loggedError && logger) {
          logger.error(`❌ Redis is UNAVAILABLE on ${redisUrl.replace(/:[^:@]+@/, ':***@')}. Falling back to in-memory/DB.`);
          loggedError = true;
        }
        return 30000; // Retry gently every 30s in case managed Redis recovers
      }
      return Math.min(times * 1000, 5000);
    },
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 5000
  });

  redis.on('connect', () => {
    loggedError = false;
    if (logger) logger.info('Redis: CONNECTED');
  });

  redis.on('error', (err) => {
    if (!loggedError && logger) {
      logger.error(`❌ Redis connection error: ${err.message}`);
      loggedError = true;
    }
  });

  return redis;
};

module.exports = createRedisClient;
