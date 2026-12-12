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
    // Sends the ShopMy gift guide. Links can be changed in Vercel without touching code:
    //   GUIDE_SHOPMY_LINK  (default: the ShopMy shop; "off" leaves it out)
    //   GUIDE_AMAZON_LINK  (default: off. Amazon is left out of DMs until Staci confirms
    //                       Associates rules allow storefront links in private messages.)
    // If both are off, GUIDE comments are skipped.
    message: (env) => {
      const amazon = linkFrom(env.GUIDE_AMAZON_LINK, null);
      const shopmy = linkFrom(env.GUIDE_SHOPMY_LINK, 'https://shopmy.us/shop?Curator_id=179755&tab=collections&Section_id=2004956');
      const close = ' A few of my favorite little luxuries for gifting and for your own soft life. Some links are affiliate links. #ad Stay simpli luxe.';
      if (amazon && shopmy) return `Here are the Simpli Luxe gift guides, Luxe Lifer. On Amazon: ${amazon} On ShopMy: ${shopmy}${close}`;
      if (amazon || shopmy) return `Here is the Simpli Luxe gift guide, Luxe Lifer: ${amazon || shopmy}${close}`;
      return null;
    },
    missingNote: 'both gift guide links are off; set GUIDE_AMAZON_LINK or GUIDE_SHOPMY_LINK in Vercel',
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

function linkFrom(value, fallback) {
  const v = String(value ?? '').trim();
  if (v.toLowerCase() === 'off') return null;
  return v || fallback;
}

// Returns { text } or { missing: 'what to fix' }.
export function buildMessage(keyword, env) {
  const text = typeof keyword.message === 'function' ? keyword.message(env) : keyword.message;
  if (!text) return { missing: keyword.missingNote || 'message is empty' };
  return { text };
}
