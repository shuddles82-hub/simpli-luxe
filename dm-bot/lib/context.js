import { redisFromEnv, createStore } from './store.js';
import { createIg } from './ig.js';
import { createHandler } from './handle.js';

export function context(env = process.env) {
  const store = createStore(redisFromEnv(env));
  const ig = createIg({ store, env });
  const handleComment = createHandler({ store, ig, env });
  return { store, ig, handleComment };
}

// Shared check for /api/poll, /api/log and /api/refresh.
// Accepts "Authorization: Bearer <CRON_SECRET>" (Vercel cron, cron-job.org header) or ?key=<CRON_SECRET>.
export function authorized(req, env = process.env) {
  const secret = String(env.CRON_SECRET || '').trim();
  if (!secret) return false;
  const header = String(req.headers.authorization || '');
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(req.url, 'http://x');
  return url.searchParams.get('key') === secret;
}
