// Progress calculations. The rule throughout: unknown is never shown as zero.
// A goal only gets a number when real recorded data supports one.

import type { ProgressMethod } from "./constants";

export type ProgressResult = {
  /** 0 to 1, or null when progress cannot be honestly measured yet. */
  value: number | null;
  method: ProgressMethod;
  isManual: boolean;
  /** True for reflective goals (faith, relationship) that are intentionally never scored. */
  isReflective: boolean;
  /** Why value is null, or a short description of how it was measured. */
  note: string;
};

export type GoalForProgress = {
  progress_method: ProgressMethod;
  status: string;
  baseline: number | null;
  target_value: number | null;
  actual_value: number | null;
  manual_progress: number | null;
  unit?: string | null;
};

export type TaskForProgress = { status: string; archived_at?: string | null };

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function numericProgress(baseline: number | null, target: number | null, actual: number | null) {
  if (target === null || target === undefined) return { value: null, note: "No target value set yet" };
  if (baseline === null || baseline === undefined) return { value: null, note: "Baseline not recorded yet" };
  if (actual === null || actual === undefined) return { value: null, note: "No actual value recorded yet" };
  if (target === baseline) return { value: null, note: "Target equals baseline" };
  // Works for increasing goals (savings) and decreasing goals (debt balance).
  return { value: clamp01((actual - baseline) / (target - baseline)), note: "Measured from recorded values" };
}

export function taskProgress(tasks: TaskForProgress[]) {
  const counted = tasks.filter((t) => t.status !== "cancelled" && !t.archived_at);
  if (counted.length === 0) return { value: null, note: "No linked tasks yet" };
  const done = counted.filter((t) => t.status === "done").length;
  return { value: done / counted.length, note: `${done} of ${counted.length} linked tasks done` };
}

export function childrenProgress(children: ProgressResult[]) {
  const known = children.filter((c) => c.value !== null) as (ProgressResult & { value: number })[];
  if (known.length === 0) return { value: null, note: "No measurable sub-goals yet" };
  const avg = known.reduce((s, c) => s + c.value, 0) / known.length;
  return { value: avg, note: `Average of ${known.length} measurable sub-goal${known.length === 1 ? "" : "s"}` };
}

export function computeGoalProgress(
  goal: GoalForProgress,
  linkedTasks: TaskForProgress[],
  children: ProgressResult[],
): ProgressResult {
  const base = { method: goal.progress_method, isManual: false, isReflective: false };
  switch (goal.progress_method) {
    case "numeric":
      return { ...base, ...numericProgress(goal.baseline, goal.target_value, goal.actual_value) };
    case "tasks":
      return { ...base, ...taskProgress(linkedTasks) };
    case "children":
      return { ...base, ...childrenProgress(children) };
    case "milestone":
      return goal.status === "Completed"
        ? { ...base, value: 1, note: "Reached" }
        : { ...base, value: 0, note: "Not yet reached" };
    case "manual":
      if (goal.manual_progress === null || goal.manual_progress === undefined)
        return { ...base, isManual: true, value: null, note: "No manual estimate entered" };
      return { ...base, isManual: true, value: clamp01(goal.manual_progress / 100), note: "Manual estimate" };
    case "none":
    default:
      return { ...base, isReflective: true, value: null, note: "Reflective, not measured" };
  }
}

export type DomainSummary = {
  average: number | null;
  measurable: number;
  /** Milestone goals (reached or not). Counted separately so a future event never drags an average to zero. */
  milestones: number;
  reflective: number;
  unmeasured: number;
  completed: number;
  total: number;
};

/**
 * Roll-up across a set of goals. Averages only goals with a real, gradual measurement.
 * Milestone goals are counted on their own, because "not yet reached" is not slow progress.
 */
export function summarize(items: { status: string; progress: ProgressResult }[]): DomainSummary {
  let sum = 0;
  let measurable = 0;
  let milestones = 0;
  let reflective = 0;
  let unmeasured = 0;
  let completed = 0;
  for (const it of items) {
    if (it.status === "Completed") completed++;
    if (it.progress.isReflective) reflective++;
    else if (it.progress.method === "milestone") milestones++;
    else if (it.progress.value === null) unmeasured++;
    else {
      measurable++;
      sum += it.progress.value;
    }
  }
  return {
    average: measurable ? sum / measurable : null,
    measurable,
    milestones,
    reflective,
    unmeasured,
    completed,
    total: items.length,
  };
}

export function formatPercent(v: number | null): string {
  if (v === null) return "";
  return `${Math.round(v * 100)}%`;
}
