import { Redis } from '@upstash/redis';

// Vercel's Upstash for Redis integration sets KV_REST_API_URL and KV_REST_API_TOKEN;
// a direct Upstash connection sets UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.
export function redisFromEnv(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Redis is not connected. In Vercel, add Upstash for Redis under Storage, connect it to this project, then redeploy.');
  // automaticDeserialization off: Instagram ids are 17+ digits and would lose precision as numbers.
  return new Redis({ url, token, automaticDeserialization: false });
}

const LOG_KEY = 'log';
const LOG_SIZE = 300;

export function createStore(redis) {
  return {
    async claim(key, ttlSec) {
      return (await redis.set(key, '1', { nx: true, ex: ttlSec })) === 'OK';
    },
    async release(key) {
      await redis.del(key);
    },
    async incr(key, ttlSec) {
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, ttlSec);
      return n;
    },
    async log(entry) {
      await redis.lpush(LOG_KEY, JSON.stringify(entry));
      await redis.ltrim(LOG_KEY, 0, LOG_SIZE - 1);
    },
    async readLog(limit = 100) {
      const rows = await redis.lrange(LOG_KEY, 0, limit - 1);
      return rows.map((r) => (typeof r === 'string' ? JSON.parse(r) : r));
    },
    // Values are stored as JSON text, so ids stay strings and objects round-trip.
    async get(key) {
      const raw = await redis.get(key);
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch { return raw; }
    },
    async set(key, value) {
      await redis.set(key, JSON.stringify(value));
    },
  };
}
