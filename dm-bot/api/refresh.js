import { context, authorized } from '../lib/context.js';

// Instagram tokens last 60 days. Vercel's daily cron calls this; it refreshes once a week.
export default async function handler(req, res) {
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { ig, store } = context();
  const saved = await store.get('ig:token');
  const last = saved && saved.refreshedAt ? new Date(saved.refreshedAt).getTime() : 0;
  if (Date.now() - last < 7 * 24 * 60 * 60 * 1000) {
    return res.status(200).json({ ok: true, skipped: 'refreshed less than 7 days ago', refreshedAt: saved.refreshedAt });
  }
  try {
    const data = await ig.refreshToken();
    if (data.skipped) return res.status(200).json({ ok: true, skipped: 'Facebook or Unified login token, nothing to renew' });
    await store.log({ at: new Date().toISOString(), source: 'refresh', outcome: 'token refreshed', note: `valid for ${Math.round((data.expires_in || 0) / 86400)} days` });
    return res.status(200).json({ ok: true, refreshed: true });
  } catch (err) {
    const note = String(err.message || err).slice(0, 300);
    await store.log({ at: new Date().toISOString(), source: 'refresh', outcome: 'failed', note });
    return res.status(500).json({ ok: false, error: note });
  }
}
