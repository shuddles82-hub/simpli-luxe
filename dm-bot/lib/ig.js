import crypto from 'node:crypto';

// Two kinds of Meta token work here:
//   Instagram login (token starts with "IG"): calls go to graph.instagram.com.
//   Facebook or Unified login (token starts with "EAA"): calls go to graph.facebook.com,
//     through the Facebook Page your Instagram account is connected to.
// IG_LOGIN=instagram or IG_LOGIN=facebook in Vercel overrides the automatic choice.
export function loginKind(token, env) {
  const forced = String(env.IG_LOGIN || '').trim().toLowerCase();
  if (forced === 'instagram' || forced === 'facebook') return forced;
  return /^IG/.test(String(token || '').trim()) ? 'instagram' : 'facebook';
}

export function createIg({ store, env, fetchImpl = fetch }) {
  const version = env.IG_API_VERSION || 'v23.0';

  async function token() {
    // A refreshed token saved by /api/refresh wins over the one first pasted into Vercel.
    const saved = await store.get('ig:token');
    const t = (saved && saved.token) || env.IG_ACCESS_TOKEN;
    if (!t) throw new Error('IG_ACCESS_TOKEN is not set in Vercel');
    return String(t).trim();
  }

  async function call(path, { method = 'GET', body, as } = {}) {
    const t = as || (await token());
    const host = loginKind(await token(), env) === 'instagram' ? 'graph.instagram.com' : 'graph.facebook.com';
    const res = await fetchImpl(`https://${host}/${version}${path}`, {
      method,
      headers: { Authorization: `Bearer ${t}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      const e = data.error || {};
      throw new Error(`Instagram ${res.status}: ${e.message || 'request failed'}${e.code ? ` (code ${e.code})` : ''}`);
    }
    return data;
  }

  // Facebook or Unified login: find the Page that holds @simpli_staci, and its Page token.
  // The Page token stays in memory only; Redis keeps just the ids and username.
  let account = null;
  async function facebookAccount() {
    if (account) return account;
    const me = await call('/me?fields=id,name,instagram_business_account{id,username}');
    if (me.instagram_business_account) {
      account = { pageId: me.id, pageToken: await token(), igId: me.instagram_business_account.id, username: me.instagram_business_account.username };
    } else {
      const pages = (await call('/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50')).data || [];
      const withIg = pages.filter((p) => p.instagram_business_account);
      const pick = withIg.find((p) => String(p.instagram_business_account.username || '').toLowerCase() === String(env.IG_USERNAME || 'simpli_staci').toLowerCase()) || withIg[0];
      if (!pick) throw new Error('This token can see no Facebook Page with an Instagram account connected. In Meta, add the Page that @simpli_staci is linked to when you generate the token.');
      account = { pageId: pick.id, pageToken: pick.access_token, igId: pick.instagram_business_account.id, username: pick.instagram_business_account.username };
    }
    await store.set('ig:user_id', String(account.igId));
    if (account.username) await store.set('ig:username', account.username);
    return account;
  }

  let ownId = null;
  return {
    token,
    async kind() {
      return loginKind(await token(), env);
    },
    async ownUserId() {
      if (ownId) return ownId;
      if ((await this.kind()) === 'facebook') {
        ownId = String((await facebookAccount()).igId);
        return ownId;
      }
      ownId = await store.get('ig:user_id');
      if (!ownId) {
        const me = await call('/me?fields=user_id,username');
        ownId = String(me.user_id || me.id);
        await store.set('ig:user_id', ownId);
        if (me.username) await store.set('ig:username', me.username);
      }
      return ownId;
    },
    async recentMedia(limit) {
      const id = await this.ownUserId();
      const as = (await this.kind()) === 'facebook' ? (await facebookAccount()).pageToken : undefined;
      const data = await call(`/${id}/media?fields=id,timestamp&limit=${limit}`, { as });
      return data.data || [];
    },
    async comments(mediaId) {
      const as = (await this.kind()) === 'facebook' ? (await facebookAccount()).pageToken : undefined;
      const data = await call(`/${mediaId}/comments?fields=id,text,timestamp,from&limit=50`, { as });
      return data.data || [];
    },
    // A private reply: a DM to the person who left the comment.
    async sendPrivateReply(commentId, text) {
      const body = { recipient: { comment_id: commentId }, message: { text } };
      if ((await this.kind()) === 'facebook') {
        const a = await facebookAccount();
        return call(`/${a.pageId}/messages`, { method: 'POST', body, as: a.pageToken });
      }
      const id = await this.ownUserId();
      return call(`/${id}/messages`, { method: 'POST', body });
    },
    async refreshToken() {
      if ((await this.kind()) === 'facebook') {
        // Page tokens made from a long-lived login don't expire, so there is nothing to renew.
        return { skipped: true };
      }
      const res = await fetchImpl(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(await token())}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) throw new Error(`Token refresh failed: ${(data.error && data.error.message) || res.status}`);
      await store.set('ig:token', { token: data.access_token, refreshedAt: new Date().toISOString(), expiresIn: data.expires_in });
      return data;
    },
  };
}

// Meta signs every webhook with the app secret. Reject anything that doesn't match.
export function validSignature(rawBody, header, appSecret) {
  if (!header || !appSecret) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(String(header));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Pulls comment events out of a webhook payload.
export function commentsFromWebhook(payload) {
  const out = [];
  for (const entry of (payload && payload.entry) || []) {
    for (const change of entry.changes || []) {
      if (change.field !== 'comments' || !change.value) continue;
      const v = change.value;
      out.push({
        id: v.id,
        text: v.text,
        fromId: v.from && v.from.id,
        fromUsername: v.from && v.from.username,
        mediaId: v.media && v.media.id,
        timestamp: entry.time ? new Date(entry.time * 1000).toISOString() : undefined,
        source: 'webhook',
      });
    }
  }
  return out;
}
