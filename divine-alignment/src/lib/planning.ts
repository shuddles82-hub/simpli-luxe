// Planning helpers: recurrence, workload notes and date overlap detection.
// These flag things gently. They never block, reschedule or decide anything.

import { addDays, addMonths, rangeOf, startOfWeek, endOfWeek, formatDay, type DatePrecision } from "./dates";
import type { Recurrence } from "./constants";

export function nextDueDate(due: string | null, recurrence: Recurrence, today: string): string | null {
  if (recurrence === "none") return null;
  const from = due ?? today;
  switch (recurrence) {
    case "daily":
      return addDays(from, 1);
    case "weekly":
      return addDays(from, 7);
    case "monthly":
      return addMonths(from, 1);
    case "yearly":
      return addMonths(from, 12);
  }
}

export type WorkloadTask = { id: string; title: string; due_date: string | null; priority: string; status: string };

export type WorkloadNote = { kind: "heavy_week" | "same_day_high"; message: string; taskIds: string[] };

const OPEN = new Set(["todo", "in_progress", "waiting", "needs_decision"]);

/**
 * Gentle notes for the week containing `today`:
 * - more open tasks due this week than the comfortable limit
 * - two or more high-priority tasks due on the same day
 */
export function workloadNotes(tasks: WorkloadTask[], today: string, weeklyLimit = 12): WorkloadNote[] {
  const ws = startOfWeek(today);
  const we = endOfWeek(today);
  const thisWeek = tasks.filter((t) => OPEN.has(t.status) && t.due_date && t.due_date >= ws && t.due_date <= we);
  const notes: WorkloadNote[] = [];
  if (thisWeek.length > weeklyLimit) {
    notes.push({
      kind: "heavy_week",
      message: `This week holds ${thisWeek.length} open tasks, more than your comfortable limit of ${weeklyLimit}. Consider moving or releasing a few.`,
      taskIds: thisWeek.map((t) => t.id),
    });
  }
  const byDay = new Map<string, WorkloadTask[]>();
  for (const t of tasks) {
    if (!OPEN.has(t.status) || !t.due_date || t.priority !== "High" || t.due_date < today) continue;
    byDay.set(t.due_date, [...(byDay.get(t.due_date) ?? []), t]);
  }
  for (const [day, list] of [...byDay.entries()].sort()) {
    if (list.length >= 2) {
      notes.push({
        kind: "same_day_high",
        message: `${list.length} high-priority tasks are due on ${formatDay(day)}. You may want to spread them out.`,
        taskIds: list.map((t) => t.id),
      });
    }
  }
  return notes;
}

export type DatedItem = {
  id: string;
  title: string;
  kind: string;
  date_value: string | null;
  date_end?: string | null;
  date_precision: DatePrecision;
};

export type Overlap = { items: DatedItem[]; start: string; end: string };

/**
 * Groups items whose possible date ranges intersect. Used to surface, for example,
 * a target wedding month that overlaps a birthday trip. Items without a date are ignored.
 */
export function findOverlaps(items: DatedItem[]): Overlap[] {
  const ranged = items
    .map((it) => ({ it, r: rangeOf(it.date_value, it.date_precision, it.date_end) }))
    .filter((x): x is { it: DatedItem; r: { start: string; end: string } } => x.r !== null)
    .sort((a, b) => (a.r.start < b.r.start ? -1 : a.r.start > b.r.start ? 1 : 0));

  const groups: Overlap[] = [];
  let current: { items: DatedItem[]; start: string; end: string } | null = null;
  for (const { it, r } of ranged) {
    if (current && r.start <= current.end) {
      current.items.push(it);
      if (r.end > current.end) current.end = r.end;
    } else {
      if (current && current.items.length > 1) groups.push(current);
      current = { items: [it], start: r.start, end: r.end };
    }
  }
  if (current && current.items.length > 1) groups.push(current);
  return groups;
}
