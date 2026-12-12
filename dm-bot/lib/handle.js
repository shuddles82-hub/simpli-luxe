import { matchKeyword, buildMessage } from './keywords.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;

// The day in Eastern time, for "one DM per person per keyword per day".
export function easternDay(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(date);
}

// Decides what to do with one comment and does it.
// store: { claim(key, ttlSec) -> bool, release(key), incr(key, ttlSec) -> number, log(entry) }
// ig:    { ownUserId() -> string, sendPrivateReply(commentId, text) }
export function createHandler({ store, ig, env, now = () => new Date() }) {
  const dryRun = String(env.DRY_RUN ?? 'true').toLowerCase() !== 'false';

  return async function handleComment(c) {
    const base = {
      at: now().toISOString(),
      source: c.source,
      commentId: c.id,
      from: c.fromUsername || c.fromId || 'unknown',
      comment: String(c.text || '').slice(0, 140),
    };

    const keyword = matchKeyword(c.text);
    if (!keyword) return { outcome: 'no-keyword' }; // not logged, keeps the log readable

    const ownId = await ig.ownUserId();
    if (c.fromId && String(c.fromId) === String(ownId)) {
      await store.log({ ...base, keyword: keyword.key, outcome: 'skipped', note: 'your own comment' });
      return { outcome: 'own-comment' };
    }

    if (c.timestamp && now() - new Date(c.timestamp) > SEVEN_DAYS_MS) {
      await store.log({ ...base, keyword: keyword.key, outcome: 'skipped', note: 'older than 7 days, Instagram no longer allows a reply' });
      return { outcome: 'too-old' };
    }

    const built = buildMessage(keyword, env);
    if (built.missing) {
      await store.log({ ...base, keyword: keyword.key, outcome: 'skipped', note: `set ${built.missing.join(', ')} in Vercel first` });
      return { outcome: 'missing-config' };
    }

    // One reply per comment, even if the webhook and the poll both see it.
    const commentKey = `comment:${c.id}`;
    if (!(await store.claim(commentKey, 60 * 60 * 24 * 30))) return { outcome: 'already-handled' };

    // One DM per person per keyword per day.
    const personKey = `sent:${c.fromId || c.fromUsername}:${keyword.key}:${easternDay(now())}`;
    if (!(await store.claim(personKey, 60 * 60 * 48))) {
      await store.log({ ...base, keyword: keyword.key, outcome: 'skipped', note: 'already sent this person this keyword today' });
      return { outcome: 'daily-limit' };
    }

    if (dryRun) {
      await store.log({ ...base, keyword: keyword.key, outcome: 'would send', message: built.text });
      return { outcome: 'dry-run', text: built.text };
    }

    try {
      await ig.sendPrivateReply(c.id, built.text);
      await store.log({ ...base, keyword: keyword.key, outcome: 'sent', message: built.text });
      return { outcome: 'sent' };
    } catch (err) {
      const attempts = await store.incr(`attempts:${c.id}`, 60 * 60 * 24);
      const retry = attempts < MAX_ATTEMPTS;
      if (retry) {
        await store.release(commentKey);
        await store.release(personKey);
      }
      await store.log({
        ...base,
        keyword: keyword.key,
        outcome: 'failed',
        note: `${String(err.message || err).slice(0, 300)}${retry ? ` (will retry, attempt ${attempts} of ${MAX_ATTEMPTS})` : ' (gave up)'}`,
      });
      return { outcome: 'failed', retry };
    }
  };
}
