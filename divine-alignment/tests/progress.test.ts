import { describe, expect, it } from "vitest";
import { computeGoalProgress, numericProgress, summarize, taskProgress } from "@/lib/progress";
import { findOverlaps, nextDueDate, workloadNotes } from "@/lib/planning";

const goal = (over: Partial<Parameters<typeof computeGoalProgress>[0]> = {}) => ({
  progress_method: "numeric" as const,
  status: "In Progress",
  baseline: null,
  target_value: null,
  actual_value: null,
  manual_progress: null,
  ...over,
});

describe("numeric progress", () => {
  it("never treats a missing baseline as zero", () => {
    expect(numericProgress(null, 25000, 5000).value).toBeNull();
    expect(numericProgress(null, 25000, 5000).note).toMatch(/Baseline/);
  });
  it("uses an explicitly entered zero baseline", () => {
    expect(numericProgress(0, 25000, 5000).value).toBeCloseTo(0.2);
  });
  it("is unknown until an actual value is recorded", () => {
    expect(numericProgress(0, 12, null).value).toBeNull();
  });
  it("handles decreasing goals such as paying down a balance", () => {
    expect(numericProgress(20000, 5000, 12500).value).toBeCloseTo(0.5);
  });
  it("clamps to 0..1", () => {
    expect(numericProgress(0, 100, 150).value).toBe(1);
    expect(numericProgress(0, 100, -5).value).toBe(0);
  });
});

describe("task-based progress", () => {
  it("is unknown with no tasks, and ignores released or archived tasks", () => {
    expect(taskProgress([]).value).toBeNull();
    expect(
      taskProgress([{ status: "done" }, { status: "todo" }, { status: "cancelled" }, { status: "done", archived_at: "x" }]).value,
    ).toBe(0.5);
  });
});

describe("computeGoalProgress", () => {
  it("never scores reflective goals", () => {
    const r = computeGoalProgress(goal({ progress_method: "none" }), [], []);
    expect(r.value).toBeNull();
    expect(r.isReflective).toBe(true);
  });
  it("marks manual progress as manual", () => {
    const r = computeGoalProgress(goal({ progress_method: "manual", manual_progress: 40 }), [], []);
    expect(r).toMatchObject({ value: 0.4, isManual: true });
  });
  it("averages only measurable sub-goals", () => {
    const kids = [
      computeGoalProgress(goal({ baseline: 0, target_value: 10, actual_value: 5 }), [], []),
      computeGoalProgress(goal({ progress_method: "none" }), [], []),
      computeGoalProgress(goal(), [], []),
    ];
    expect(computeGoalProgress(goal({ progress_method: "children" }), [], kids).value).toBeCloseTo(0.5);
  });
});

describe("summarize", () => {
  it("reports no average when nothing is measurable", () => {
    const s = summarize([{ status: "Planned", progress: computeGoalProgress(goal(), [], []) }]);
    expect(s.average).toBeNull();
    expect(s.unmeasured).toBe(1);
  });
});

describe("summarize with milestones", () => {
  it("keeps a not-yet-reached milestone out of the average", () => {
    const s = summarize([
      { status: "Planned", progress: computeGoalProgress(goal({ progress_method: "milestone" }), [], []) },
      { status: "In Progress", progress: computeGoalProgress(goal({ baseline: 0, target_value: 10, actual_value: 5 }), [], []) },
    ]);
    expect(s.average).toBeCloseTo(0.5);
    expect(s.milestones).toBe(1);
  });
});

describe("planning helpers", () => {
  it("advances repeating tasks", () => {
    expect(nextDueDate("2027-01-31", "monthly", "2027-01-31")).toBe("2027-02-28");
    expect(nextDueDate(null, "weekly", "2026-12-02")).toBe("2026-12-09");
    expect(nextDueDate("2026-12-02", "none", "2026-12-02")).toBeNull();
  });

  it("flags a heavy week and same-day high priorities without changing anything", () => {
    const tasks = Array.from({ length: 4 }, (_, i) => ({ id: `t${i}`, title: `T${i}`, due_date: "2026-12-03", priority: "High", status: "todo" }));
    const notes = workloadNotes(tasks, "2026-12-02", 3);
    expect(notes.map((n) => n.kind)).toEqual(["heavy_week", "same_day_high"]);
  });

  it("finds an overlap between a target month, a late-month trip and a birthday", () => {
    const groups = findOverlaps([
      { id: "w", title: "Wedding", kind: "wedding", date_value: "2027-10", date_precision: "month" },
      { id: "t", title: "Trip", kind: "travel", date_value: "2027-10", date_precision: "late_month" },
      { id: "b", title: "Birthday", kind: "birthday", date_value: "2027-10-12", date_precision: "day" },
      { id: "h", title: "Honeymoon", kind: "travel", date_value: null, date_precision: "unknown" },
      { id: "p", title: "Spring trip", kind: "travel", date_value: "2027-03-03", date_end: "2027-03-06", date_precision: "day" },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.id).sort()).toEqual(["b", "t", "w"]);
  });
});
