import type Database from "better-sqlite3";
import { canCountdown, daysBetween, nextAnnualOccurrence, rangeOf, sortKey } from "../dates";
import type { MilestoneInput } from "../validation";
import type { Milestone } from "./types";
import { newId, nowStamp, NotFoundError } from "./util";

export function getMilestone(conn: Database.Database, id: string): Milestone | undefined {
  return conn.prepare("SELECT * FROM milestones WHERE id = ?").get(id) as Milestone | undefined;
}

export function listMilestones(conn: Database.Database, opts: { includeArchived?: boolean; domain?: string } = {}): Milestone[] {
  const where = [opts.includeArchived ? "1=1" : "archived_at IS NULL"];
  const params: string[] = [];
  if (opts.domain) {
    where.push("domain_id = ?");
    params.push(opts.domain);
  }
  const rows = conn.prepare(`SELECT * FROM milestones WHERE ${where.join(" AND ")}`).all(...params) as Milestone[];
  return rows.sort((a, b) => sortKey(a.date_value, a.date_precision).localeCompare(sortKey(b.date_value, b.date_precision)));
}

export type MilestoneView = Milestone & {
  /** The date this milestone is next relevant (next anniversary for yearly ones). */
  nextDate: string | null;
  /** Years since the original date, for yearly milestones. */
  years: number | null;
  /** Days until nextDate. Only set for confirmed exact dates, never for targets or proposals. */
  countdown: number | null;
};

export function viewMilestone(m: Milestone, today: string): MilestoneView {
  let nextDate: string | null = m.date_precision === "day" ? m.date_value : null;
  let years: number | null = null;
  if (m.recurs_annually && m.date_value && m.date_precision === "day") {
    const n = nextAnnualOccurrence(m.date_value, today);
    nextDate = n.date;
    years = n.years;
  }
  const countdown = nextDate && canCountdown(m.date_precision, m.date_status) ? daysBetween(today, nextDate) : null;
  return { ...m, nextDate, years, countdown };
}

/** Upcoming means: not completed, or yearly, and its date range has not fully passed. */
export function upcomingMilestones(conn: Database.Database, today: string, limit = 6): MilestoneView[] {
  return listMilestones(conn)
    .map((m) => viewMilestone(m, today))
    .filter((m) => {
      if (m.recurs_annually) return true;
      if (m.completed_at) return false;
      if (!m.date_value) return true;
      // Keep month and quarter targets visible through the end of their window.
      const range = rangeOf(m.date_value, m.date_precision, m.date_end);
      return !range || range.end >= today;
    })
    .sort((a, b) => {
      const ak = a.nextDate ?? sortKey(a.date_value, a.date_precision);
      const bk = b.nextDate ?? sortKey(b.date_value, b.date_precision);
      return ak.localeCompare(bk);
    })
    .slice(0, limit);
}

export function createMilestone(conn: Database.Database, input: MilestoneInput, source = "user"): Milestone {
  const now = nowStamp();
  const id = newId("ms");
  const row = { id, ...input, source, created_at: now, updated_at: now, completed_at: null, archived_at: null };
  conn
    .prepare(`INSERT INTO milestones (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map((k) => "@" + k).join(", ")})`)
    .run(row);
  return getMilestone(conn, id)!;
}

export function updateMilestone(conn: Database.Database, id: string, input: MilestoneInput): Milestone {
  if (!getMilestone(conn, id)) throw new NotFoundError("Milestone not found");
  const row = { ...input, updated_at: nowStamp(), id };
  conn
    .prepare(`UPDATE milestones SET ${Object.keys(row).filter((k) => k !== "id").map((k) => `${k} = @${k}`).join(", ")} WHERE id = @id`)
    .run(row);
  return getMilestone(conn, id)!;
}

export function setMilestoneCompleted(conn: Database.Database, id: string, completed: boolean) {
  const now = nowStamp();
  conn.prepare("UPDATE milestones SET completed_at = ?, updated_at = ? WHERE id = ?").run(completed ? now : null, now, id);
}
export function archiveMilestone(conn: Database.Database, id: string, archived: boolean) {
  const now = nowStamp();
  conn.prepare("UPDATE milestones SET archived_at = ?, updated_at = ? WHERE id = ?").run(archived ? now : null, now, id);
}
export function deleteMilestone(conn: Database.Database, id: string) {
  conn.prepare("DELETE FROM milestones WHERE id = ?").run(id);
}
