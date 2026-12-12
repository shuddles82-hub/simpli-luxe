// Comment keywords and the DM each one sends.
// Matching: the comment is lowercased and everything except letters and numbers is removed,
// so "Winter List!", "winterlist" and "WINTER LIST 🎄" all read as "winterlist".
//   contains: the keyword can sit anywhere in the comment ("I want the winter list please").
//   exact:    the whole comment must be the keyword, because these are everyday words.

export const KEYWORDS = [
  {
    key: 'WINTERLIST',
    match: 'contains',
    terms: ['winterlist'],
    message:
      'Okay, Luxe Lifer, here is your Winter List: https://simpliluxe.kit.com/winterlist Small upgrades, cozy rituals, and the little luxuries making this season feel softer. New here? Follow along for everyday luxury that does not need a big budget. Stay simpli luxe.',
  },
  {
    key: 'GUIDE',
    match: 'exact',
    terms: ['guide', 'giftguide'],
    // {GUIDE_LINK} is filled from the GUIDE_LINK environment variable in Vercel.
    // Until it is set, GUIDE comments are logged and skipped, never sent with a blank link.
    message:
      'Here is the Simpli Luxe gift guide, Luxe Lifer: {GUIDE_LINK} A few of my favorite little luxuries for gifting and for your own soft life. Some links are affiliate links. #ad Stay simpli luxe.',
    needs: ['GUIDE_LINK'],
  },
  {
    key: 'APP',
    match: 'exact',
    terms: ['app'],
    message:
      'Here is the Simpli Luxe App, Luxe Lifer: https://simpliluxe.com Your home for Luxe Life Lessons, Simpli Sips rituals, and little luxuries that make ordinary days feel intentional. Stay simpli luxe.',
  },
];

export function normalize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Returns the first keyword the comment matches, or null.
export function matchKeyword(text, keywords = KEYWORDS) {
  const n = normalize(text);
  if (!n) return null;
  for (const k of keywords) {
    for (const t of k.terms) {
      if (k.match === 'exact' ? n === t : n.includes(t)) return k;
    }
  }
  return null;
}

// Fills {PLACEHOLDERS} from env. Returns { text } or { missing: [...] }.
export function buildMessage(keyword, env) {
  const missing = (keyword.needs || []).filter((name) => !String(env[name] || '').trim());
  if (missing.length) return { missing };
  const text = keyword.message.replace(/\{([A-Z_]+)\}/g, (_, name) => String(env[name] || '').trim());
  return { text };
}
