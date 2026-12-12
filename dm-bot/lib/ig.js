import crypto from 'node:crypto';

// Instagram API with Instagram Login (graph.instagram.com).
export function createIg({ store, env, fetchImpl = fetch }) {
  const version = env.IG_API_VERSION || 'v23.0';
  const base = `https://graph.instagram.com/${version}`;

  async function token() {
    // A refreshed token saved by /api/refresh wins over the one first pasted into Vercel.
    const saved = await store.get('ig:token');
    const t = (saved && saved.token) || env.IG_ACCESS_TOKEN;
    if (!t) throw new Error('IG_ACCESS_TOKEN is not set in Vercel');
    return String(t).trim();
  }

  async function call(path, { method = 'GET', body } = {}) {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      const e = data.error || {};
      throw new Error(`Instagram ${res.status}: ${e.message || 'request failed'}${e.code ? ` (code ${e.code})` : ''}`);
    }
    return data;
  }

  let ownId = null;
  return {
    token,
    async ownUserId() {
      if (ownId) return ownId;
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
      const data = await call(`/${id}/media?fields=id,timestamp&limit=${limit}`);
      return data.data || [];
    },
    async comments(mediaId) {
      const data = await call(`/${mediaId}/comments?fields=id,text,timestamp,from&limit=50`);
      return data.data || [];
    },
    // A private reply: a DM to the person who left the comment.
    async sendPrivateReply(commentId, text) {
      const id = await this.ownUserId();
      return call(`/${id}/messages`, { method: 'POST', body: { recipient: { comment_id: commentId }, message: { text } } });
    },
    async refreshToken() {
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
