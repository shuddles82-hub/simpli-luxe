import type Database from "better-sqlite3";
import type { FocusPeriod } from "./types";
import { newId, nowStamp, ValidationError } from "./util";

export function getPeriod(conn: Database.Database, key: string): FocusPeriod | undefined {
  return conn.prepare("SELECT * FROM focus_periods WHERE period_key = ?").get(key) as FocusPeriod | undefined;
}

export function listPeriods(conn: Database.Database): FocusPeriod[] {
  return conn.prepare("SELECT * FROM focus_periods ORDER BY period_key").all() as FocusPeriod[];
}

export function upsertPeriod(
  conn: Database.Database,
  p: { period_key: string; title: string; focus: string },
  source = "user",
): FocusPeriod {
  const kind = /^\d{4}-Q[1-4]$/.test(p.period_key) ? "quarter" : /^\d{4}-(0[1-9]|1[0-2])$/.test(p.period_key) ? "month" : null;
  if (!kind) throw new ValidationError("Use a period like 2027-Q1 or 2027-03");
  const now = nowStamp();
  conn
    .prepare(
      `INSERT INTO focus_periods (id, period_key, kind, title, focus, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(period_key) DO UPDATE SET title = excluded.title, focus = excluded.focus, updated_at = excluded.updated_at`,
    )
    .run(newId("period"), p.period_key, kind, p.title.trim().slice(0, 120), p.focus.trim().slice(0, 4000), source, now, now);
  return getPeriod(conn, p.period_key)!;
}
