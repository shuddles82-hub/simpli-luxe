import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { matchKeyword, buildMessage, KEYWORDS } from '../lib/keywords.js';
import { createHandler, easternDay } from '../lib/handle.js';
import { validSignature, commentsFromWebhook } from '../lib/ig.js';

function fakeStore() {
  const keys = new Map();
  const logs = [];
  return {
    keys, logs,
    async claim(k) { if (keys.has(k)) return false; keys.set(k, 1); return true; },
    async release(k) { keys.delete(k); },
    async incr(k) { const n = (keys.get(k) || 0) + 1; keys.set(k, n); return n; },
    async log(e) { logs.push(e); },
  };
}

function fakeIg({ fail = false } = {}) {
  const sent = [];
  return { sent, async ownUserId() { return '17841400000000001'; }, async sendPrivateReply(id, text) { if (fail) throw new Error('boom'); sent.push({ id, text }); } };
}

const NOW = new Date('2026-12-14T15:00:00Z');
const comment = (over = {}) => ({ id: 'c1', text: 'WINTERLIST', fromId: '999', fromUsername: 'luxelifer', timestamp: '2026-12-14T14:59:00Z', source: 'webhook', ...over });

test('keyword matching', () => {
  assert.equal(matchKeyword('WINTERLIST').key, 'WINTERLIST');
  assert.equal(matchKeyword('winter list please!! 🎄').key, 'WINTERLIST');
  assert.equal(matchKeyword('Winter-List').key, 'WINTERLIST');
  assert.equal(matchKeyword('GUIDE').key, 'GUIDE');
  assert.equal(matchKeyword('gift guide').key, 'GUIDE');
  assert.equal(matchKeyword('Guide 🎁').key, 'GUIDE');
  assert.equal(matchKeyword('App').key, 'APP');
  // Everyday words inside a sentence must not fire.
  assert.equal(matchKeyword('this guide is so helpful'), null);
  assert.equal(matchKeyword('I love the app'), null);
  assert.equal(matchKeyword('happy holidays'), null);
  assert.equal(matchKeyword(''), null);
});

test('messages follow the brand rules', () => {
  for (const k of KEYWORDS) {
    const t = buildMessage(k, {}).text;
    assert.ok(!t.includes('\u2014'), `${k.key} has an em dash`);
    assert.ok(t.endsWith('Stay simpli luxe.'), `${k.key} sign-off`);
    assert.ok(t.length < 1000);
  }
});

test('GUIDE sends ShopMy only by default; Amazon only if a link is set', () => {
  const guide = KEYWORDS.find((k) => k.key === 'GUIDE');
  const def = buildMessage(guide, {}).text;
  assert.match(def, /gift guide, Luxe Lifer: https:\/\/shopmy\.us\/shop\?Curator_id=179755/);
  assert.ok(!/amazon|a\.co/i.test(def));
  assert.match(def, /#ad Stay simpli luxe\.$/);
  const custom = buildMessage(guide, { GUIDE_SHOPMY_LINK: ' https://shopmy.us/collections/gift ' }).text;
  assert.match(custom, /Luxe Lifer: https:\/\/shopmy\.us\/collections\/gift A few/);
  const both = buildMessage(guide, { GUIDE_AMAZON_LINK: 'https://a.co/d/0evyo9Yv' }).text;
  assert.match(both, /On Amazon: https:\/\/a\.co\/d\/0evyo9Yv On ShopMy:/);
  assert.ok(buildMessage(guide, { GUIDE_SHOPMY_LINK: 'off' }).missing);
});

test('messages follow the brand rules (GUIDE included)', () => {
  const guide = KEYWORDS.find((k) => k.key === 'GUIDE');
  const t = buildMessage(guide, {}).text;
  assert.ok(!t.includes('\u2014'));
  assert.ok(t.length < 1000);
});

test('dry run logs and sends nothing', async () => {
  const store = fakeStore(), ig = fakeIg();
  const h = createHandler({ store, ig, env: { DRY_RUN: 'true' }, now: () => NOW });
  const r = await h(comment());
  assert.equal(r.outcome, 'dry-run');
  assert.equal(ig.sent.length, 0);
  assert.equal(store.logs[0].outcome, 'would send');
});

test('DRY_RUN defaults to on when missing', async () => {
  const store = fakeStore(), ig = fakeIg();
  const r = await createHandler({ store, ig, env: {}, now: () => NOW })(comment());
  assert.equal(r.outcome, 'dry-run');
});

test('live send, once per comment, once per person per keyword per day', async () => {
  const store = fakeStore(), ig = fakeIg();
  const h = createHandler({ store, ig, env: { DRY_RUN: 'false' }, now: () => NOW });
  assert.equal((await h(comment())).outcome, 'sent');
  assert.equal((await h(comment({ source: 'poll' }))).outcome, 'already-handled');
  assert.equal((await h(comment({ id: 'c2', text: 'winter list' }))).outcome, 'daily-limit');
  assert.equal((await h(comment({ id: 'c3', text: 'APP' }))).outcome, 'sent');
  assert.equal(ig.sent.length, 2);
  assert.equal(ig.sent[0].id, 'c1');
});

test('skips own comments, old comments and non-keywords', async () => {
  const store = fakeStore(), ig = fakeIg();
  const h = createHandler({ store, ig, env: { DRY_RUN: 'false' }, now: () => NOW });
  assert.equal((await h(comment({ fromId: '17841400000000001' }))).outcome, 'own-comment');
  assert.equal((await h(comment({ id: 'old', timestamp: '2026-12-01T00:00:00Z' }))).outcome, 'too-old');
  assert.equal((await h(comment({ id: 'x', text: 'so pretty' }))).outcome, 'no-keyword');
  assert.equal(ig.sent.length, 0);
});

test('failed send retries up to 3 times, then gives up', async () => {
  const store = fakeStore(), ig = fakeIg({ fail: true });
  const h = createHandler({ store, ig, env: { DRY_RUN: 'false' }, now: () => NOW });
  assert.equal((await h(comment())).retry, true);
  assert.equal((await h(comment())).retry, true);
  assert.equal((await h(comment())).retry, false);
  assert.equal((await h(comment())).outcome, 'already-handled');
});

test('Eastern day boundary', () => {
  assert.equal(easternDay(new Date('2026-12-15T03:00:00Z')), '2026-12-14');
});

test('webhook signature and payload', () => {
  const body = Buffer.from(JSON.stringify({ object: 'instagram', entry: [{ id: '1', time: 1797000000, changes: [{ field: 'comments', value: { id: 'c9', text: 'APP', from: { id: '5', username: 'a' }, media: { id: 'm1' } } }] }] }));
  const sig = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex');
  assert.ok(validSignature(body, sig, 'secret'));
  assert.ok(!validSignature(body, sig, 'other'));
  assert.ok(!validSignature(body, undefined, 'secret'));
  const c = commentsFromWebhook(JSON.parse(body));
  assert.equal(c[0].id, 'c9');
  assert.equal(c[0].fromUsername, 'a');
  assert.equal(c[0].mediaId, 'm1');
});

test('picks the right Meta host from the token', async () => {
  const { loginKind, createIg } = await import('../lib/ig.js');
  assert.equal(loginKind('IGAAxyz', {}), 'instagram');
  assert.equal(loginKind('EAAGxyz', {}), 'facebook');
  assert.equal(loginKind('EAAGxyz', { IG_LOGIN: 'instagram' }), 'instagram');

  // Facebook or Unified login with a user token: finds the Page, sends through it with the Page token.
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, auth: opts.headers.Authorization, body: opts.body });
    const u = new URL(url);
    let data = {};
    if (u.pathname.endsWith('/me')) data = { id: 'user1', name: 'Staci' };
    else if (u.pathname.endsWith('/me/accounts')) data = { data: [{ id: 'page9', access_token: 'PAGETOKEN', instagram_business_account: { id: '178414', username: 'simpli_staci' } }] };
    else if (u.pathname.endsWith('/page9/messages')) data = { recipient_id: 'r', message_id: 'm' };
    return { ok: true, status: 200, json: async () => data };
  };
  const mem = new Map();
  const store = { async get(k) { return mem.get(k) ?? null; }, async set(k, v) { mem.set(k, v); } };
  const ig = createIg({ store, env: { IG_ACCESS_TOKEN: 'EAAuser' }, fetchImpl });
  assert.equal(await ig.ownUserId(), '178414');
  await ig.sendPrivateReply('c1', 'hi');
  const send = calls.at(-1);
  assert.match(send.url, /^https:\/\/graph\.facebook\.com\/v23\.0\/page9\/messages$/);
  assert.equal(send.auth, 'Bearer PAGETOKEN');
  assert.deepEqual(JSON.parse(send.body), { recipient: { comment_id: 'c1' }, message: { text: 'hi' } });
  assert.equal(mem.get('ig:username'), 'simpli_staci');
  assert.deepEqual(await ig.refreshToken(), { skipped: true });
});
