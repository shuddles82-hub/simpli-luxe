// Input validation for every write. Forms post strings, so empty strings become null
// and numbers are parsed strictly. A blank number field stays null, never zero.

import { z } from "zod";
import {
  COMMITMENT,
  DOMAIN_IDS,
  GOAL_LEVELS,
  GOAL_STATUSES,
  GOAL_TYPES,
  MILESTONE_KINDS,
  PRIORITIES,
  PROGRESS_METHODS,
  RECURRENCE,
  TARGET_APPROVAL,
  TASK_STATUSES,
  VISIBILITY,
  EFFORTS,
} from "./constants";
import { isValidISODate, normalizeFuzzy, type DatePrecision } from "./dates";

const ids = <T extends { id: string }>(list: readonly T[]) => list.map((x) => x.id) as [string, ...string[]];

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim())
    .pipe(z.string().max(max));

const nullableId = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : null))
  .pipe(z.string().regex(/^[a-z]+_[a-z0-9]+$/).nullable());

const nullableNumber = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const s = (v ?? "").replace(/[$,\s]/g, "");
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: "custom", message: "Enter a number" });
      return z.NEVER;
    }
    return n;
  });

const nullableDay = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : null))
  .refine((v) => v === null || isValidISODate(v), "Enter a valid date");

const precision = z.enum(["day", "month", "late_month", "quarter", "year", "unknown"]);

export const goalInput = z
  .object({
    title: trimmed(200).min(1, "A title is required"),
    description: optionalText(4000),
    year: z.coerce.number().int().min(2000).max(2100),
    level: z.enum(ids(GOAL_LEVELS)),
    period_key: optionalText(20).transform((v) => v || null),
    domain_id: z.enum(DOMAIN_IDS),
    category: optionalText(80),
    parent_id: nullableId,
    target_precision: precision,
    target_date: optionalText(20),
    goal_type: z.enum(ids(GOAL_TYPES)),
    progress_method: z.enum(ids(PROGRESS_METHODS)),
    baseline: nullableNumber,
    target_value: nullableNumber,
    actual_value: nullableNumber,
    unit: optionalText(40).transform((v) => v || null),
    target_approval: z.enum(ids(TARGET_APPROVAL)),
    manual_progress: nullableNumber.refine((v) => v === null || (v >= 0 && v <= 100), "Use a value from 0 to 100"),
    priority: z.enum(PRIORITIES),
    owner: trimmed(60).min(1, "Choose an owner"),
    commitment: z.enum(ids(COMMITMENT)),
    status: z.enum(GOAL_STATUSES),
    visibility: z.enum(ids(VISIBILITY)),
    notes: optionalText(8000),
  })
  .transform((g, ctx) => {
    const p = g.target_precision as DatePrecision;
    const target_date = normalizeFuzzy(g.target_date || null, p);
    if (g.target_date && p !== "unknown" && target_date === null) {
      ctx.addIssue({ code: "custom", path: ["target_date"], message: "That date does not match the chosen precision" });
    }
    if (g.progress_method === "manual" && g.manual_progress === null) {
      // Allowed: manual goals may exist without an estimate yet. Shown as "No manual estimate entered".
    }
    return { ...g, target_date, target_precision: target_date ? p : ("unknown" as DatePrecision) };
  });
export type GoalInput = z.output<typeof goalInput>;

export const taskInput = z.object({
  title: trimmed(200).min(1, "A title is required"),
  goal_id: nullableId,
  domain_id: z.enum(DOMAIN_IDS),
  category: optionalText(80),
  due_date: nullableDay,
  priority: z.enum(PRIORITIES),
  owner: trimmed(60).min(1, "Choose an owner"),
  status: z.enum(ids(TASK_STATUSES)),
  effort: z.enum(ids(EFFORTS)).or(z.literal("")).optional().transform((v) => v ?? ""),
  notes: optionalText(8000),
  recurrence: z.enum(ids(RECURRENCE)),
  visibility: z.enum(ids(VISIBILITY)),
});
export type TaskInput = z.output<typeof taskInput>;

export const milestoneInput = z
  .object({
    title: trimmed(200).min(1, "A title is required"),
    description: optionalText(4000),
    domain_id: z.enum(DOMAIN_IDS),
    kind: z.enum(ids(MILESTONE_KINDS)),
    date_precision: precision,
    date_value: optionalText(20),
    date_end: nullableDay,
    date_status: z.enum(["confirmed", "target", "proposed", "tentative", "contingent", "to_be_decided"]),
    recurs_annually: z
      .string()
      .optional()
      .transform((v) => (v === "on" || v === "1" || v === "true" ? 1 : 0) as 0 | 1),
    linked_goal_id: nullableId,
    visibility: z.enum(ids(VISIBILITY)),
    notes: optionalText(8000),
  })
  .transform((m, ctx) => {
    const p = m.date_precision as DatePrecision;
    const date_value = normalizeFuzzy(m.date_value || null, p);
    if (m.date_value && p !== "unknown" && date_value === null) {
      ctx.addIssue({ code: "custom", path: ["date_value"], message: "That date does not match the chosen precision" });
    }
    const date_end = p === "day" ? m.date_end : null;
    if (date_end && date_value && date_end < date_value) {
      ctx.addIssue({ code: "custom", path: ["date_end"], message: "The end date is before the start date" });
    }
    // Without a date there is nothing to confirm. Countdowns separately require an exact, confirmed day.
    const date_status = date_value ? m.date_status : "to_be_decided";
    // Yearly repeats only make sense for an exact day.
    const recurs_annually = p === "day" ? m.recurs_annually : (0 as const);
    return {
      ...m,
      date_value,
      date_end,
      date_status,
      recurs_annually,
      date_precision: date_value ? p : ("unknown" as DatePrecision),
    };
  });
export type MilestoneInput = z.output<typeof milestoneInput>;

export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
