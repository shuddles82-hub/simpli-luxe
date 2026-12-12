// Content access for pages: live Airtable records when Published rows
// exist, the built-in fallback content otherwise. Detail pages look
// items up by id against the same lists, so fallback content is just
// as linkable as live content.

import {
  getShiftFeed,
  getLessons,
  getSips,
  getEditIssues,
  getStyledCapsules,
  getShopCollections,
  getLittleLuxuries,
  getInsiderWeekly,
  getLuxeCode,
  getPortfolioPieces,
} from './airtable';
import {
  FALLBACK_SHIFT_FEED,
  FALLBACK_LESSONS,
  FALLBACK_SIPS,
  FALLBACK_EDIT_ISSUES,
  FALLBACK_STYLED,
  FALLBACK_COLLECTIONS,
  FALLBACK_LUXURIES,
  FALLBACK_INSIDER_WEEKLY,
  FALLBACK_LUXE_CODE,
} from './fallback';
import { HTML_ONLY_EDIT_ISSUES, editHtmlUrl, editSlug } from './editHtml';

export async function getShiftFeedContent() {
  const live = await getShiftFeed();
  return live.length > 0 ? live : FALLBACK_SHIFT_FEED;
}

export async function getLessonsContent() {
  const live = await getLessons();
  return live.length > 0 ? live : FALLBACK_LESSONS;
}

export async function getSipsContent() {
  const live = await getSips();
  return live.length > 0 ? live : FALLBACK_SIPS;
}

function isBlank(v) {
  return v == null || v === '' || (Array.isArray(v) && v.length === 0);
}

// Every issue gets an htmlUrl when its full HTML magazine exists, and
// HTML-only issues not yet in Airtable are added in (or fill any blank
// fields of their Airtable row). Newest first, only the newest is New.
export async function getEditIssuesContent() {
  const live = await getEditIssues();
  const base = (live.length > 0 ? live : FALLBACK_EDIT_ISSUES).map((issue) => {
    const known = HTML_ONLY_EDIT_ISSUES.find((h) => h.volume === Number(issue.volume));
    if (!known) return issue;
    const merged = { ...issue };
    for (const [key, value] of Object.entries(known)) {
      if (key !== 'id' && isBlank(merged[key])) merged[key] = value;
    }
    return merged;
  });
  const volumes = new Set(base.map((i) => Number(i.volume)));
  const extra = HTML_ONLY_EDIT_ISSUES.filter((i) => !volumes.has(i.volume));
  return [...base, ...extra]
    .map((i) => ({ ...i, htmlUrl: editHtmlUrl(i.volume), slug: editSlug(i.volume) }))
    .sort((a, b) => (Number(b.volume) || 0) - (Number(a.volume) || 0))
    .map((i, idx) => ({ ...i, isNew: idx === 0 }));
}

export async function getStyledContent() {
  const live = await getStyledCapsules();
  return live.length > 0 ? live : FALLBACK_STYLED;
}

export async function getCollectionsContent() {
  const live = await getShopCollections();
  const collections = live.filter((c) => c.type !== 'Kit Product');
  return collections.length > 0 ? collections : FALLBACK_COLLECTIONS;
}

export async function getFeaturedCollections() {
  const live = await getShopCollections({ featuredOnly: true });
  if (live.length > 0) return live.slice(0, 3);
  return FALLBACK_COLLECTIONS.filter((c) => c.featured).slice(0, 3);
}

// No fallback here on purpose: brands judge real work, so placeholder
// pieces would mislead. An empty list shows a "first pieces" note.
export async function getPortfolioContent() {
  return getPortfolioPieces();
}

export async function getShiftItemById(id) {
  const items = await getShiftFeedContent();
  return items.find((i) => i.id === id) || null;
}

export async function getLessonById(id) {
  const items = await getLessonsContent();
  return items.find((i) => i.id === id) || null;
}

export async function getSipById(id) {
  const items = await getSipsContent();
  return items.find((i) => i.id === id) || null;
}

// Accepts a record id or a volume address like vol-08 (or vol-8).
export async function getEditIssueById(id) {
  const items = await getEditIssuesContent();
  const vol = /^vol-?(\d+)$/i.exec(String(id));
  if (vol) return items.find((i) => Number(i.volume) === Number(vol[1])) || null;
  return items.find((i) => i.id === id) || null;
}

export async function getLuxuriesContent() {
  const live = await getLittleLuxuries();
  return live.length > 0 ? live : FALLBACK_LUXURIES;
}

export async function getInsiderWeeklyContent() {
  const live = await getInsiderWeekly();
  return live.length > 0 ? live : FALLBACK_INSIDER_WEEKLY;
}

export async function getInsiderItemById(id) {
  const items = await getInsiderWeeklyContent();
  return items.find((i) => i.id === id) || null;
}

export async function getLuxeCodeContent() {
  const live = await getLuxeCode();
  return live.length > 0 ? live : FALLBACK_LUXE_CODE;
}

export async function getLuxeCodeById(id) {
  const items = await getLuxeCodeContent();
  return items.find((i) => i.id === id) || null;
}

// Premium (Luxe Insider) items must never leave the server whole unless
// the requester is a verified Insider. Anything handed to a client
// component is serialized into the page, so pages pass these teasers,
// and the /api/*/[id] routes send the full item after the tier check.
// Free items pass through untouched.
export function insiderTeaser(item) {
  if (!item?.premium) return item;
  const { body, quote, ...teaser } = item;
  return teaser;
}

export function lessonTeaser(item) {
  if (!item?.premium) return item;
  const { body, quote, ...teaser } = item;
  return teaser;
}

export function sipTeaser(sip) {
  if (!sip?.premium) return sip;
  const { ingredients, howToMake, ritualMoment, vibeNotes, flavorProfile, ...teaser } = sip;
  return teaser;
}
