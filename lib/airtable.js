// Server-only Airtable access. The token never reaches the browser:
// these functions run in server components and API routes only.
// Every function returns [] when Airtable is unreachable or env vars
// are missing, so the site always renders its built-in content.

const REVALIDATE_SECONDS = 600;
const PAGE_SIZE = 100; // Airtable's maximum per request
const MAX_PAGES = 10; // safety stop: 1,000 published records per table

// `table` may be a string or an array of candidate names; the first
// name that exists in the base wins. Airtable bases in the wild name
// these tables slightly differently ("Luxe Life Lesson" vs "Luxe Life
// Lessons"), and a name mismatch must degrade gracefully, not break
// the site.
// `fallbackFilterFormula` lets a caller ask for a formula that
// references a field which may not exist yet on every base (e.g. a
// "Publish Date" scheduling field) without risking the whole series
// going empty: if Airtable rejects the primary formula (unknown
// field), this retries once with the safer fallback before giving up.
async function fetchRecords(table, { sortField, filterFormula, fallbackFilterFormula } = {}) {
  const token = process.env.AIRTABLE_TOKEN;
  const baseId = process.env.AIRTABLE_BASE_ID;
  if (!token || !baseId) return [];

  function buildParams(formula, offset) {
    const params = new URLSearchParams();
    params.set('filterByFormula', formula || "TRIM({Status})='Published'");
    params.set('pageSize', String(PAGE_SIZE));
    if (sortField) {
      params.append('sort[0][field]', sortField);
      params.append('sort[0][direction]', 'desc');
    }
    if (offset) params.set('offset', offset);
    return params;
  }

  // Airtable hands back at most 100 records per request, plus an
  // `offset` when there are more. Follow it so a table that grows past
  // one page never silently drops records. Returns null if the first
  // request is rejected (wrong table name, unknown field in the formula).
  async function fetchAllPages(name, formula) {
    const records = [];
    let offset = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = `https://api.airtable.com/v0/${baseId}/${encodeURIComponent(name)}?${buildParams(formula, offset).toString()}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        next: { revalidate: REVALIDATE_SECONDS },
      });
      if (!res.ok) return page === 0 ? null : records;
      const data = await res.json();
      if (Array.isArray(data.records)) records.push(...data.records);
      offset = data.offset || null;
      if (!offset) break;
    }
    return records;
  }

  const names = Array.isArray(table) ? table : [table];
  for (const name of names) {
    try {
      const records = await fetchAllPages(name, filterFormula);
      if (records) return records;
      if (fallbackFilterFormula) {
        const fallbackRecords = await fetchAllPages(name, fallbackFilterFormula);
        if (fallbackRecords) return fallbackRecords;
      }
      // table not found under this name (or fallback also failed); try the next
    } catch {
      // network trouble; trying another name won't help
      return [];
    }
  }
  return [];
}

// Real-world records vary: field names drift ("How To Make It" vs
// "How to Make It", "Attachments" vs "Attachment", content in the
// primary "Text"/"Name" field instead of "Title") and select options
// sometimes carry trailing spaces. Read defensively and trim.
function field(fields, ...names) {
  for (const name of names) {
    const v = fields[name];
    if (v !== undefined && v !== null && v !== '') {
      return typeof v === 'string' ? v.trim() : v;
    }
  }
  return '';
}

// Long-text fields hold lists as one item per line (sometimes with
// bullet characters, checkmark emoji, or an all-caps header line).
// Turn them into clean arrays.
function splitList(text) {
  if (!text) return [];
  return String(text)
    .split(/\r?\n|•/)
    .map((s) =>
      s
        .replace(/^[\s✦✓✔✅❇☑️\u{FE0F}\-–*]+/u, '')
        .replace(/^\d+[.)]\s*/, '')
        .trim()
    )
    .filter(Boolean)
    .filter((s) => !/^(ingredients|how to make( it)?|directions|steps)$/i.test(s));
}

function attachmentUrl(fields, name = 'Attachment') {
  for (const key of [name, `${name}s`]) {
    const att = fields[key];
    if (Array.isArray(att) && att[0] && att[0].url) return att[0].url;
  }
  return null;
}

// Every attachment in a field, not just the first, each tagged with
// whether it is a video clip. Used by tables where a single field can
// hold a mix of photos and a short mp4 (Life's Little Luxuries).
function attachmentsList(fields, name = 'Attachments') {
  for (const key of [name, name.endsWith('s') ? name.slice(0, -1) : `${name}s`]) {
    const att = fields[key];
    if (Array.isArray(att) && att.length > 0) {
      return att
        .filter((a) => a && a.url)
        .map((a) => ({
          url: a.url,
          isVideo: /^video\//.test(a.type || '') || /\.(mp4|mov|webm)(\?|$)/i.test(a.url),
        }));
    }
  }
  return [];
}

function firstHexColors(text, max = 5) {
  if (!text) return [];
  const matches = String(text).match(/#[0-9a-fA-F]{6}\b/g) || [];
  return matches.slice(0, max);
}

// Soft Life Shift table. Holds both Shift Cards and Notes to Self
// (Type field). Returned in feed order: Episode descending.
export async function getShiftFeed() {
  const records = await fetchRecords('Soft Life Shift', { sortField: 'Episode' });
  const items = records.map((r) => {
    const f = r.fields || {};
    return {
      id: r.id,
      type: field(f, 'Type') === 'Note to Self' ? 'note' : 'shift',
      title: field(f, 'Title', 'Text', 'Name'),
      subtitle: field(f, 'Subtitle'),
      body: field(f, 'Body'),
      quote: field(f, 'Quote'),
      letGoOf: splitList(field(f, 'Let Go Of')),
      inviteIn: splitList(field(f, 'Invite In')),
      tip: field(f, 'Tip'),
      journalingPrompt: field(f, 'Journaling Prompt'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      episode: f['Episode'] || null,
      image: attachmentUrl(f),
      isNew: false,
    };
  });
  const newestShift = items.find((i) => i.type === 'shift');
  if (newestShift) newestShift.isNew = true;
  return items;
}

export async function getLessons() {
  const records = await fetchRecords(['Luxe Life Lessons', 'Luxe Life Lesson'], {
    sortField: 'Episode',
  });
  return records.map((r, i) => {
    const f = r.fields || {};
    return {
      id: r.id,
      episode: f['Episode'] || null,
      title: field(f, 'Title', 'Text', 'Name'),
      subtitle: field(f, 'Subtitle'),
      body: field(f, 'Body'),
      quote: field(f, 'Quote'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      category: field(f, 'Category'),
      image: attachmentUrl(f),
      premium: Boolean(f['Premium']),
      isNew: i === 0,
    };
  });
}

export async function getSips() {
  const records = await fetchRecords(['The Simpli Sip', 'Simpli Sip'], {
    sortField: 'Episode',
  });
  return records.map((r, i) => {
    const f = r.fields || {};
    return {
      id: r.id,
      episode: f['Episode'] || null,
      title: field(f, 'Title', 'Text', 'Name'),
      vibe: field(f, 'Vibe'),
      flavorProfile: field(f, 'Flavor Profile'),
      ingredients: splitList(field(f, 'Ingredients')),
      howToMake: splitList(field(f, 'How to Make It', 'How To Make It')),
      ritualMoment: field(f, 'Ritual Moment'),
      vibeNotes: field(f, 'Vibe Notes'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      flavorTags: Array.isArray(f['Flavor Tags'])
        ? f['Flavor Tags'].map((t) => String(t).trim())
        : [],
      image: attachmentUrl(f),
      premium: Boolean(f['Premium']),
      isNew: i === 0,
    };
  });
}

// The Simpli Edit: one row per newsletter issue (Volume). Each issue
// is a full magazine, so this pulls every section field, not just the
// cover. The /edit/[id] reader page renders them all.
export async function getEditIssues() {
  const records = await fetchRecords('The Simpli Edit', { sortField: 'Volume' });
  return records.map((r, i) => {
    const f = r.fields || {};
    return {
      id: r.id,
      volume: f['Volume'] || null,
      title: field(f, 'Title', 'Text', 'Name'),
      subtitle: field(f, 'Subtitle'),
      tagline: field(f, 'Tagline'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      pullQuote: field(f, 'Pull Quote'),
      cover: attachmentUrl(f),
      pdfUrl: attachmentUrl(f, 'PDF'),
      isNew: i === 0,
      lessonTitle: field(f, 'Luxe Life Lesson Title'),
      lessonBody: field(f, 'Luxe Life Lesson Body'),
      styledTitle: field(f, 'Simpli Styled Title'),
      capsuleFormulas: splitList(field(f, 'Capsule Formulas')),
      capsuleStaples: splitList(field(f, 'Capsule Staples')),
      shiftBody: field(f, 'Soft Life Shift Body'),
      letGoOf: splitList(field(f, 'Let Go Of')),
      inviteIn: splitList(field(f, 'Invite In')),
      lifestyleBody: field(f, 'Lifestyle & Home Body'),
      sipName: field(f, 'Simpli Sip Name'),
      shopUnder30: splitList(field(f, 'Shop Edit Under $30')),
      shopUnder75: splitList(field(f, 'Shop Edit Under $75')),
      shopSplurges: splitList(field(f, 'Shop Edit Splurges', 'Shop Edit Splurge')),
      editorsNote: field(f, "Editors Note", "Editor's Note"),
    };
  });
}

export async function getStyledCapsules() {
  const records = await fetchRecords('Simpli Styled');
  // No sortable field for recency in this table; sort by record creation.
  records.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  return records.map((r, i) => {
    const f = r.fields || {};
    const formulas = [];
    for (let n = 1; n <= 10; n++) {
      const v = f[`Outfit Formula ${n}`];
      if (v) formulas.push(v);
    }
    return {
      id: r.id,
      name: field(f, 'Capsule Name', 'Title', 'Text', 'Name'),
      tagline: field(f, 'Tagline'),
      season: field(f, 'Season'),
      era: field(f, 'Era'),
      category: field(f, 'Category'),
      palette: firstHexColors(f['Color Palette']),
      staples: splitList(field(f, 'Capsule Staples')),
      formulas,
      styleNotes: field(f, 'Style Notes'),
      styleTip: field(f, 'Style Tip'),
      ltkLink: field(f, 'LTK Link'),
      shopMyLink: field(f, 'ShopMy Link'),
      image: attachmentUrl(f),
      isNew: i === 0,
    };
  });
}

// The Luxe Code: the flagship weekly series. One row per episode. Cover
// Image and Formula Card Image are their own dedicated attachment
// fields (not the generic "Attachment"/"Attachments" most other tables
// use), and Shop Link is a single plain URL, not a ShopMy/LTK pair.
export async function getLuxeCode() {
  const records = await fetchRecords(['Luxe Code', 'The Luxe Code'], { sortField: 'Episode Number' });
  return records.map((r, i) => {
    const f = r.fields || {};
    return {
      id: r.id,
      episode: f['Episode Number'] || null,
      title: field(f, 'Episode Title', 'Title', 'Text', 'Name'),
      hook: field(f, 'Hook'),
      quote: field(f, 'Quote'),
      formula: field(f, 'Formula Summary', 'Formula', 'Summary', 'Body'),
      formulaSteps: splitList(field(f, 'Formula Summary', 'Formula', 'Summary', 'Body')),
      category: field(f, 'Category'),
      shopLink: field(f, 'Shop Link'),
      image: attachmentUrl(f, 'Cover Image'),
      formulaCardMedia: attachmentsList(f, 'Formula Card Image'),
      isNew: i === 0,
    };
  });
}

// Life's Little Luxuries: short, image-led moments. A record may carry
// several photos (or a short video clip) in one Attachments field; the
// feed shows the first as the cover and the rest live in a carousel.
export async function getLittleLuxuries() {
  const records = await fetchRecords(["Life's Little Luxuries", 'Little Luxuries']);
  records.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  return records.map((r, i) => {
    const f = r.fields || {};
    const media = attachmentsList(f);
    return {
      id: r.id,
      title: field(f, 'Title', 'Text', 'Name'),
      body: field(f, 'Body', 'Caption', 'Description'),
      category: field(f, 'Category'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      media,
      cover: media[0]?.url || null,
      isNew: i === 0,
    };
  });
}

// Insider Weekly: the Luxe Insider content hub, five recurring pillars
// (Daily Affirmation, Sunday Reset, Money Monday, Wellness Wednesday,
// Weekend Luxury Guide). Field names mirror the "Content Queue" AI
// pipeline's Draft* fields, so approved queue items can be copied over
// with almost no re-typing.
// A record with a future "Publish Date" stays hidden until that date
// and time passes, even if Status is already Published. This lets Staci
// approve Money Monday / Wellness Wednesday content in advance and
// have it appear automatically on the right day. An empty or absent
// Publish Date publishes immediately, so existing records are unaffected.
export async function getInsiderWeekly() {
  const records = await fetchRecords('Insider Weekly', {
    filterFormula:
      "AND(TRIM({Status})='Published', OR({Publish Date}='', IS_BEFORE({Publish Date}, NOW())))",
    fallbackFilterFormula: "TRIM({Status})='Published'",
  });
  records.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  return records.map((r, i) => {
    const f = r.fields || {};
    return {
      id: r.id,
      title: field(f, 'Title', 'Text', 'Name'),
      pillar: field(f, 'Pillar'),
      body: field(f, 'Body'),
      quote: field(f, 'Quote'),
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      premium: Boolean(f['Premium']),
      isNew: i === 0,
    };
  });
}

export async function getShopCollections({ featuredOnly = false } = {}) {
  const filterFormula = featuredOnly
    ? "AND(TRIM({Status})='Published',{Featured}=1)"
    : "TRIM({Status})='Published'";
  const records = await fetchRecords('Shop Collections', { filterFormula });
  records.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  return records.map((r) => {
    const f = r.fields || {};
    return {
      id: r.id,
      name: field(f, 'Collection Name', 'Title', 'Text', 'Name'),
      tagline: field(f, 'Tagline'),
      description: field(f, 'Description'),
      type: field(f, 'Type'),
      category: field(f, 'Category'),
      price: f['Price'] || null,
      kitTier: field(f, 'Kit Tier'),
      whatsIncluded: splitList(field(f, "What's Included")),
      shopMyLink: field(f, 'ShopMy Link'),
      ltkLink: field(f, 'LTK Link'),
      kitLink: field(f, 'Kit Link'),
      productCount: f['Product Count'] || null,
      era: field(f, 'Era'),
      season: field(f, 'Season'),
      featured: Boolean(f['Featured']),
      image: attachmentUrl(f),
    };
  });
}

// Instagram and TikTok links become embeddable players; anything else
// (YouTube, Drive, a hosted file) shows as a "Watch" link card. Query
// strings are dropped, since share links carry tracking parameters.
function portfolioMedia(rawLink) {
  let url;
  try {
    url = new URL(String(rawLink).trim());
  } catch {
    return null;
  }
  url.search = '';
  url.hash = '';
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'instagram.com') {
    const m = url.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
    if (m) {
      const kind = m[1] === 'reels' ? 'reel' : m[1];
      return {
        link: `https://www.instagram.com/${kind}/${m[2]}/`,
        embedUrl: `https://www.instagram.com/${kind}/${m[2]}/embed/`,
        platform: 'Instagram',
      };
    }
  }
  if (host === 'tiktok.com') {
    const m = url.pathname.match(/\/video\/(\d+)/);
    if (m) {
      return {
        link: url.toString(),
        embedUrl: `https://www.tiktok.com/embed/v2/${m[1]}`,
        platform: 'TikTok',
      };
    }
  }
  return { link: url.toString(), embedUrl: null, platform: '' };
}

// UGC portfolio for /studio. Reads the Concierge's Portfolio Pipeline
// table, but only rows marked "In portfolio" with a link, and only the
// public fields. Scripts, hooks, shot lists and notes never leave the
// server, because whatever a page renders is readable by anyone.
export async function getPortfolioPieces() {
  const records = await fetchRecords('Portfolio Pipeline', {
    filterFormula: "AND(TRIM({Status})='In portfolio',{Portfolio Link}!='')",
  });
  records.sort((a, b) => new Date(b.createdTime) - new Date(a.createdTime));
  return records
    .map((r) => {
      const f = r.fields || {};
      const media = portfolioMedia(field(f, 'Portfolio Link'));
      if (!media) return null;
      return {
        id: r.id,
        title: field(f, 'Title'),
        category: field(f, 'Category'),
        deliverable: field(f, 'Deliverable'),
        brand: field(f, 'Product / Brand'),
        ...media,
      };
    })
    .filter(Boolean);
}
