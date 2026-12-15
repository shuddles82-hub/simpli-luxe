import { context, authorized } from '../lib/context.js';
import { KEYWORDS } from '../lib/keywords.js';
import { loginKind } from '../lib/ig.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default async function handler(req, res) {
  if (!authorized(req)) return res.status(401).send('Add ?key= with your CRON_SECRET to the address.');

  const env = process.env;
  const dryRun = String(env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
  let rows = [], pollLast = null, tokenInfo = null, username = null, problem = null;
  try {
    const { store } = context();
    rows = await store.readLog(100);
    pollLast = await store.get('poll:last');
    tokenInfo = await store.get('ig:token');
    username = await store.get('ig:username');
  } catch (err) {
    problem = String(err.message || err);
  }

  const status = [
    ['Mode', dryRun ? 'DRY RUN: logs "would send", sends nothing' : 'LIVE: sending DMs'],
    ['Account', username ? '@' + username : 'not checked yet (runs on the first comment or poll)'],
    ['Keywords', KEYWORDS.map((k) => k.key).join(', ')],
    ['GUIDE links', ['GUIDE_AMAZON_LINK', 'GUIDE_SHOPMY_LINK'].map((n) => `${n.replace('GUIDE_', '').replace('_LINK', '')}: ${String(env[n] || '').trim().toLowerCase() === 'off' ? 'off' : String(env[n] || '').trim() ? 'custom link' : 'default'}`).join(', ')],
    ['Last poll', pollLast ? `${pollLast.at}${pollLast.error ? ' ERROR: ' + pollLast.error : `, ${pollLast.posts} posts, ${pollLast.comments} comments`}` : 'none yet'],
    ['Login type', String(env.IG_ACCESS_TOKEN || '').trim() ? (loginKind(env.IG_ACCESS_TOKEN, env) === 'instagram' ? 'Instagram login (graph.instagram.com)' : 'Facebook or Unified login (graph.facebook.com, through your Page)') : 'IG_ACCESS_TOKEN NOT SET'],
    ['Token', tokenInfo && tokenInfo.refreshedAt ? `refreshed ${tokenInfo.refreshedAt}` : 'using the token pasted into Vercel'],
    ...(problem ? [['Problem', problem]] : []),
  ];

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Simpli Luxe DM bot log</title>
<style>body{font:15px -apple-system,Segoe UI,sans-serif;background:#F5F0E8;color:#0D0D0D;margin:0;padding:24px 16px}
h1{font:500 30px Georgia,serif;margin:0 0 16px}table{border-collapse:collapse;width:100%;background:#FBF8F2}
td,th{border-bottom:1px solid #E2D8C6;padding:8px;text-align:left;vertical-align:top;font-size:14px}th{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#57514A}
.wrap{max-width:1000px;margin:0 auto}.scroll{overflow-x:auto}.status td:first-child{font-weight:600;width:120px}
.sent{color:#2f6b3a;font-weight:600}.failed,.error{color:#a33;font-weight:600}.would{color:#8C6A2F;font-weight:600}</style></head>
<body><div class="wrap"><h1>Simpli Luxe DM bot</h1>
<table class="status">${status.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>
<h2 style="font:500 22px Georgia,serif;margin:28px 0 10px">Activity, newest first</h2>
<div class="scroll"><table><tr><th>When (UTC)</th><th>From</th><th>Keyword</th><th>Result</th><th>Comment</th><th>Message or note</th></tr>
${rows.length ? rows.map((r) => `<tr><td>${esc(r.at)}<br><small>${esc(r.source)}</small></td><td>${esc(r.from)}</td><td>${esc(r.keyword)}</td>
<td class="${r.outcome === 'sent' ? 'sent' : r.outcome === 'would send' ? 'would' : /fail|error/.test(r.outcome) ? 'failed' : ''}">${esc(r.outcome)}</td>
<td>${esc(r.comment)}</td><td>${esc(r.message || r.note)}</td></tr>`).join('') : '<tr><td colspan="6">Nothing yet. Comment a keyword from a second account to test.</td></tr>'}
</table></div></div></body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(html);
}
