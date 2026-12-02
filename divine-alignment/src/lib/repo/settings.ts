import type Database from "better-sqlite3";
import { DEFAULT_TIMEZONE } from "../dates";

export type Profile = {
  ownerName: string;
  appName: string;
  editionYear: number;
  editionTitle: string;
  milestoneLabel: string;
  theme: string;
  tagline: string;
  supportingPhrase: string;
  principles: string[];
  affirmation: string;
  scriptureRef: string;
  scriptureText: string;
  timezone: string;
  currency: string;
  owners: string[];
  weeklyTaskLimit: number;
};

export const DEFAULT_PROFILE: Profile = {
  ownerName: "",
  appName: "Divine Alignment",
  editionYear: new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0),
  editionTitle: "",
  milestoneLabel: "",
  theme: "Divine Alignment",
  tagline: "My Life. Our Life. My Legacy.",
  supportingPhrase: "A life intentionally built.",
  principles: ["Faith", "Love", "Legacy", "Abundance"],
  affirmation: "",
  scriptureRef: "",
  scriptureText: "",
  timezone: DEFAULT_TIMEZONE,
  currency: "USD",
  owners: [],
  weeklyTaskLimit: 12,
};

export const WIDGETS = [
  { id: "focus", label: "Theme, affirmation and current focus" },
  { id: "today", label: "Today's three most important actions" },
  { id: "week", label: "Weekly priorities" },
  { id: "deadlines", label: "Upcoming deadlines" },
  { id: "milestones", label: "Upcoming life milestones" },
  { id: "domains", label: "Goal progress by life domain" },
  { id: "decisions", label: "Items requiring a decision" },
  { id: "wedding", label: "Wedding planning summary" },
  { id: "travel", label: "Upcoming travel" },
  { id: "finance", label: "Financial summary" },
  { id: "business", label: "Business revenue summary" },
  { id: "habits", label: "Habit summary" },
  { id: "reflection", label: "Gratitude or prayer prompt" },
  { id: "completed", label: "Recently completed" },
] as const;
export type WidgetId = (typeof WIDGETS)[number]["id"];
export type WidgetConfig = { id: WidgetId; visible: boolean }[];

export const DEFAULT_WIDGETS: WidgetConfig = WIDGETS.map((w) => ({ id: w.id, visible: true }));

export function getSetting<T>(conn: Database.Database, key: string, fallback: T): T {
  const row = conn.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setSetting(conn: Database.Database, key: string, value: unknown): void {
  conn
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, JSON.stringify(value));
}

export function getProfile(conn: Database.Database): Profile {
  const stored = getSetting<Partial<Profile>>(conn, "profile", {});
  const p = { ...DEFAULT_PROFILE, ...stored };
  if (!p.owners.length && p.ownerName) p.owners = [p.ownerName];
  return p;
}

/** Saved order plus any widgets added in a later version, appended visible. */
export function getWidgets(conn: Database.Database): WidgetConfig {
  const stored = getSetting<WidgetConfig>(conn, "dashboard_widgets", DEFAULT_WIDGETS);
  const known = new Set<string>(WIDGETS.map((w) => w.id));
  const cleaned = stored.filter((w) => known.has(w.id));
  const seen = new Set(cleaned.map((w) => w.id));
  for (const w of WIDGETS) if (!seen.has(w.id)) cleaned.push({ id: w.id, visible: true });
  return cleaned;
}
