import { context } from '../lib/context.js';
import { validSignature, commentsFromWebhook } from '../lib/ig.js';

export const config = { api: { bodyParser: false } };

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  // Meta's one-time check when you save the webhook in the app dashboard.
  if (req.method === 'GET') {
    const url = new URL(req.url, 'http://x');
    const ok =
      url.searchParams.get('hub.mode') === 'subscribe' &&
      url.searchParams.get('hub.verify_token') === String(process.env.WEBHOOK_VERIFY_TOKEN || '').trim();
    if (!ok) return res.status(403).send('Verify token does not match');
    return res.status(200).send(url.searchParams.get('hub.challenge'));
  }

  if (req.method !== 'POST') return res.status(405).send('Method not allowed');

  const body = await rawBody(req);
  if (!validSignature(body, req.headers['x-hub-signature-256'], String(process.env.IG_APP_SECRET || '').trim())) {
    return res.status(401).send('Bad signature');
  }

  let payload;
  try {
    payload = JSON.parse(body.toString('utf8'));
  } catch {
    return res.status(400).send('Bad JSON');
  }

  const comments = commentsFromWebhook(payload);
  if (comments.length) {
    const { handleComment, store } = context();
    for (const c of comments) {
      try {
        await handleComment(c);
      } catch (err) {
        await store.log({ at: new Date().toISOString(), source: 'webhook', commentId: c.id, outcome: 'error', note: String(err.message || err).slice(0, 300) });
      }
    }
  }
  // Always 200 once the signature checks out, so Meta doesn't keep retrying.
  return res.status(200).send('ok');
}
