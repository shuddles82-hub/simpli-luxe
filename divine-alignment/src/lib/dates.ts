// Date helpers. All "calendar day" logic runs on plain YYYY-MM-DD strings so that
// a time zone offset can never shift a birthday or deadline by a day.
// "Today" is always computed in the configured time zone (default America/Detroit).

export const DEFAULT_TIMEZONE = "America/Detroit";

export type DatePrecision = "day" | "month" | "late_month" | "quarter" | "year" | "unknown";
export type DateStatus =
  | "confirmed"
  | "target"
  | "proposed"
  | "tentative"
  | "contingent"
  | "to_be_decided";

export const DATE_STATUS_LABEL: Record<DateStatus, string> = {
  confirmed: "Confirmed",
  target: "Target",
  proposed: "Proposed",
  tentative: "Tentative",
  contingent: "Contingent",
  to_be_decided: "To be decided",
};

export const DATE_PRECISION_LABEL: Record<DatePrecision, string> = {
  day: "Exact day",
  month: "Month",
  late_month: "Late in the month",
  quarter: "Quarter",
  year: "Year",
  unknown: "No date yet",
};

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISODate(s: string): boolean {
  const m = ISO_DAY.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function parseISODate(s: string): { y: number; m: number; d: number } {
  if (!isValidISODate(s)) throw new Error(`Invalid date: ${s}`);
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, "0");
}

export function toISO(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Calendar parts of an instant, as seen in the given time zone. */
export function zonedParts(now: Date, timeZone = DEFAULT_TIMEZONE) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(now)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    weekday: parts.weekday,
  };
}

/** Today's date (YYYY-MM-DD) in the given time zone. */
export function todayISO(timeZone = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  const p = zonedParts(now, timeZone);
  return toISO(p.year, p.month, p.day);
}

function utcMs(iso: string): number {
  const { y, m, d } = parseISODate(iso);
  return Date.UTC(y, m - 1, d);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcMs(to) - utcMs(from)) / 86_400_000);
}

export function addDays(iso: string, n: number): string {
  const dt = new Date(utcMs(iso) + n * 86_400_000);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Add months, clamping to the last day of the month (Jan 31 + 1 month = Feb 28 or 29). */
export function addMonths(iso: string, n: number): string {
  const { y, m, d } = parseISODate(iso);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return toISO(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/** 0 = Monday ... 6 = Sunday */
export function weekdayIndex(iso: string): number {
  const dow = new Date(utcMs(iso)).getUTCDay(); // 0 Sunday
  return (dow + 6) % 7;
}

/** Weeks start on Monday, matching the weekly operating system. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}

/** Week key is the Monday date of that week, which is unambiguous and sortable. */
export function weekKey(iso: string): string {
  return startOfWeek(iso);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function quarterOf(iso: string): { year: number; quarter: number; key: string } {
  const { y, m } = parseISODate(iso);
  const quarter = Math.floor((m - 1) / 3) + 1;
  return { year: y, quarter, key: `${y}-Q${quarter}` };
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function monthName(m: number): string {
  return MONTHS[m - 1];
}

/** "Wednesday, December 2, 2026" or "Dec 2, 2026". Date-only, so formatting is in UTC. */
export function formatDay(iso: string, style: "long" | "medium" | "short" = "medium"): string {
  const { y, m, d } = parseISODate(iso);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const opts: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", year: "numeric", month: "long", day: "numeric" }
      : style === "medium"
        ? { year: "numeric", month: "short", day: "numeric" }
        : { month: "short", day: "numeric" };
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(dt);
}

/**
 * A stored fuzzy date value is one of: YYYY-MM-DD, YYYY-MM, YYYY-Qn, YYYY, or empty.
 * The precision says how to read it.
 */
export function formatFuzzy(value: string | null, precision: DatePrecision, end?: string | null): string {
  if (!value || precision === "unknown") return "Date to be decided";
  switch (precision) {
    case "day": {
      if (end && end !== value) {
        const a = parseISODate(value);
        const b = parseISODate(end);
        if (a.y === b.y && a.m === b.m) return `${monthName(a.m)} ${a.d} to ${b.d}, ${a.y}`;
        return `${formatDay(value)} to ${formatDay(end)}`;
      }
      return formatDay(value);
    }
    case "month": {
      const [y, m] = value.split("-").map(Number);
      return `${monthName(m)} ${y}`;
    }
    case "late_month": {
      const [y, m] = value.split("-").map(Number);
      return `Late ${monthName(m)} ${y}`;
    }
    case "quarter": {
      const [y, q] = value.split("-Q");
      return `Q${q} ${y}`;
    }
    case "year":
      return value.slice(0, 4);
  }
}

/** First and last calendar day covered by a fuzzy date. Null when there is no date. */
export function rangeOf(
  value: string | null,
  precision: DatePrecision,
  end?: string | null,
): { start: string; end: string } | null {
  if (!value || precision === "unknown") return null;
  if (precision === "day") return { start: value, end: end && end >= value ? end : value };
  if (precision === "month" || precision === "late_month") {
    const [y, m] = value.slice(0, 7).split("-").map(Number);
    return {
      start: toISO(y, m, precision === "late_month" ? 21 : 1),
      end: toISO(y, m, daysInMonth(y, m)),
    };
  }
  if (precision === "quarter") {
    const [ys, qs] = value.split("-Q");
    const y = Number(ys);
    const q = Number(qs);
    const sm = (q - 1) * 3 + 1;
    return { start: toISO(y, sm, 1), end: toISO(y, sm + 2, daysInMonth(y, sm + 2)) };
  }
  const y = Number(value.slice(0, 4));
  return { start: toISO(y, 1, 1), end: toISO(y, 12, 31) };
}

/** Sort key: the first day the date could be. Undated items sort last. */
export function sortKey(value: string | null, precision: DatePrecision): string {
  return rangeOf(value, precision)?.start ?? "9999-12-31";
}

/** Countdowns only ever run for confirmed, exact dates. */
export function canCountdown(precision: DatePrecision, status: DateStatus): boolean {
  return precision === "day" && status === "confirmed";
}

/** Next yearly occurrence on or after `today`, and how many years since the original date. */
export function nextAnnualOccurrence(originalISO: string, today: string): { date: string; years: number } {
  const o = parseISODate(originalISO);
  const t = parseISODate(today);
  let year = Math.max(t.y, o.y);
  const candidate = (yy: number) => toISO(yy, o.m, Math.min(o.d, daysInMonth(yy, o.m)));
  if (candidate(year) < today) year += 1;
  return { date: candidate(year), years: year - o.y };
}

export function countdownLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1) return `In ${days} days`;
  return `${-days} days ago`;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Normalize a fuzzy value so it matches its precision (for example 2027-08-15 at month precision becomes 2027-08). */
export function normalizeFuzzy(value: string | null, precision: DatePrecision): string | null {
  if (!value || precision === "unknown") return null;
  const v = value.trim();
  switch (precision) {
    case "day":
      return isValidISODate(v) ? v : null;
    case "month":
    case "late_month":
      return /^\d{4}-\d{2}/.test(v) && Number(v.slice(5, 7)) >= 1 && Number(v.slice(5, 7)) <= 12 ? v.slice(0, 7) : null;
    case "quarter": {
      if (/^\d{4}-Q[1-4]$/.test(v)) return v;
      if (/^\d{4}-\d{2}/.test(v)) return quarterOf(`${v.slice(0, 7)}-01`).key;
      return null;
    }
    case "year":
      return /^\d{4}/.test(v) ? v.slice(0, 4) : null;
  }
}

/** A stored UTC timestamp shown as a calendar day in the owner's time zone. */
export function formatStamp(isoTimestamp: string, timeZone = DEFAULT_TIMEZONE): string {
  return formatDay(todayISO(timeZone, new Date(isoTimestamp)));
}
