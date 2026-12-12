import { context, authorized } from '../lib/context.js';

// Backup for the webhook: cron-job.org calls this every minute.
// Reads comments on your most recent posts from the last 7 days and handles any keyword
// the webhook missed. Each comment is only ever answered once.
export default async function handler(req, res) {
  if (!authorized(req)) return res.status(401).json({ error: 'Add the CRON_SECRET as ?key= or a Bearer header' });

  const { ig, handleComment, store } = context();
  const mediaCount = Math.min(10, Math.max(1, Number(process.env.POLL_MEDIA_COUNT || 3)));
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const counts = { posts: 0, comments: 0, handled: 0 };

  try {
    const media = (await ig.recentMedia(mediaCount)).filter((m) => !m.timestamp || new Date(m.timestamp).getTime() > cutoff);
    for (const m of media) {
      counts.posts++;
      for (const c of await ig.comments(m.id)) {
        counts.comments++;
        const r = await handleComment({
          id: c.id,
          text: c.text,
          fromId: c.from && c.from.id,
          fromUsername: c.from && c.from.username,
          mediaId: m.id,
          timestamp: c.timestamp,
          source: 'poll',
        });
        if (!['no-keyword', 'already-handled'].includes(r.outcome)) counts.handled++;
      }
    }
    await store.set('poll:last', { at: new Date().toISOString(), ...counts });
    return res.status(200).json({ ok: true, ...counts });
  } catch (err) {
    const note = String(err.message || err).slice(0, 300);
    await store.set('poll:last', { at: new Date().toISOString(), error: note });
    return res.status(500).json({ ok: false, error: note });
  }
}
