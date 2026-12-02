import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { openDatabase } from "@/lib/schema";
import { goalInput, milestoneInput, taskInput } from "@/lib/validation";
import {
  approveTarget,
  createGoal,
  goalWithProgress,
  restoreGoal,
  setGoalStatus,
  updateGoal,
  addGoalDependency,
} from "@/lib/repo/goals";
import { createTask, focusTasks, getTask, listTasks, setTaskStatus, toggleFocus } from "@/lib/repo/tasks";
import { createMilestone, upcomingMilestones, viewMilestone } from "@/lib/repo/milestones";
import { exportBackup, previewBackup, restoreBackup, wipeData } from "@/lib/repo/backup";
import { applySeed, previewSeed, type SeedFile } from "@/lib/repo/seed";
import { createOwner, createSession, userForSession, verifyPassword, getOwner } from "@/lib/repo/users";
import exampleSeed from "../seed/example.json";

let dir: string;
let file: string;
let conn: Database.Database;
const TODAY = "2026-12-02";

const goalForm = (over: Record<string, string> = {}) =>
  goalInput.parse({
    title: "Save for the future",
    year: "2027",
    level: "annual",
    domain_id: "my_life",
    target_precision: "unknown",
    goal_type: "numeric",
    progress_method: "numeric",
    target_approval: "proposed",
    priority: "Medium",
    owner: "Me",
    commitment: "individual",
    status: "Planned",
    visibility: "private",
    ...over,
  });

const taskForm = (over: Record<string, string> = {}) =>
  taskInput.parse({ title: "A task", domain_id: "my_life", priority: "Medium", owner: "Me", status: "todo", recurrence: "none", visibility: "private", ...over });

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "da-test-"));
  file = path.join(dir, "test.db");
  conn = openDatabase(file);
});
afterEach(() => {
  conn.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("goals", () => {
  it("creates, edits, completes, archives and restores a goal", () => {
    const g = createGoal(conn, goalForm({ target_value: "10000" }));
    expect(g.status).toBe("Planned");
    const edited = updateGoal(conn, g.id, goalForm({ title: "Save more", target_value: "10000", status: "In Progress" }));
    expect(edited.title).toBe("Save more");
    expect(setGoalStatus(conn, g.id, "Completed").completed_at).not.toBeNull();
    const archived = setGoalStatus(conn, g.id, "Archived");
    expect(archived.archived_at).not.toBeNull();
    expect(archived.status_before_archive).toBe("Completed");
    expect(restoreGoal(conn, g.id).status).toBe("Completed");
  });

  it("keeps proposed and approved targets distinct, and re-proposes a changed target", () => {
    const g = createGoal(conn, goalForm({ target_value: "25000" }));
    expect(g.target_approval).toBe("proposed");
    expect(approveTarget(conn, g.id).target_approval).toBe("approved");
    const changed = updateGoal(conn, g.id, goalForm({ target_value: "30000", target_approval: "approved" }));
    expect(changed.target_approval).toBe("proposed");
  });

  it("refuses to approve a target that does not exist", () => {
    const g = createGoal(conn, goalForm());
    expect(() => approveTarget(conn, g.id)).toThrow(/target value/);
  });

  it("stores a blank number as unknown, not zero", () => {
    const g = createGoal(conn, goalForm({ baseline: "", target_value: "100" }));
    expect(g.baseline).toBeNull();
    expect(goalWithProgress(conn, g.id)!.progress.value).toBeNull();
  });

  it("prevents a goal from sitting under its own sub-goal", () => {
    const parent = createGoal(conn, goalForm({ title: "Parent" }));
    const child = createGoal(conn, goalForm({ title: "Child", parent_id: parent.id }));
    expect(() => updateGoal(conn, parent.id, goalForm({ title: "Parent", parent_id: child.id }))).toThrow(/cannot sit under/);
  });

  it("prevents circular dependencies", () => {
    const a = createGoal(conn, goalForm({ title: "A" }));
    const b = createGoal(conn, goalForm({ title: "B" }));
    addGoalDependency(conn, a.id, b.id);
    expect(() => addGoalDependency(conn, b.id, a.id)).toThrow(/circular/);
  });
});

describe("tasks and goal progress", () => {
  it("completing a linked task updates the goal's progress", () => {
    const g = createGoal(conn, goalForm({ goal_type: "checklist", progress_method: "tasks", target_approval: "not_applicable" }));
    const t1 = createTask(conn, taskForm({ goal_id: g.id }));
    createTask(conn, taskForm({ goal_id: g.id, title: "Second" }));
    expect(goalWithProgress(conn, g.id)!.progress.value).toBe(0);
    setTaskStatus(conn, t1.id, "done", TODAY);
    expect(goalWithProgress(conn, g.id)!.progress.value).toBe(0.5);
  });

  it("creates the next occurrence when a repeating task is done, once", () => {
    const t = createTask(conn, taskForm({ due_date: "2026-12-06", recurrence: "weekly" }));
    setTaskStatus(conn, t.id, "done", TODAY);
    setTaskStatus(conn, t.id, "todo", TODAY);
    setTaskStatus(conn, t.id, "done", TODAY);
    const all = listTasks(conn, { view: "all" }, TODAY);
    expect(all.filter((x) => x.recurrence_parent_id === t.id)).toHaveLength(1);
    expect(all.find((x) => x.recurrence_parent_id === t.id)!.due_date).toBe("2026-12-13");
  });

  it("caps today's three and the week's three", () => {
    const ids = [1, 2, 3, 4].map((i) => createTask(conn, taskForm({ title: `T${i}` })).id);
    for (const id of ids.slice(0, 3)) expect(toggleFocus(conn, id, "today", TODAY).ok).toBe(true);
    expect(toggleFocus(conn, ids[3], "today", TODAY).ok).toBe(false);
    expect(focusTasks(conn, "today", TODAY)).toHaveLength(3);
    expect(toggleFocus(conn, ids[0], "today", TODAY).ok).toBe(true);
    expect(focusTasks(conn, "today", TODAY)).toHaveLength(2);
  });

  it("lists overdue tasks by the Detroit date passed in", () => {
    createTask(conn, taskForm({ title: "Late", due_date: "2026-12-01" }));
    createTask(conn, taskForm({ title: "Fine", due_date: "2026-12-02" }));
    expect(listTasks(conn, { view: "overdue" }, TODAY).map((t) => t.title)).toEqual(["Late"]);
  });
});

describe("milestones", () => {
  it("never counts down to a target month or a proposed date", () => {
    const wedding = createMilestone(conn, milestoneInput.parse({ title: "Wedding", domain_id: "our_life", kind: "wedding", date_precision: "month", date_value: "2027-10", date_status: "target", visibility: "private" }));
    expect(viewMilestone(wedding, TODAY).countdown).toBeNull();
    const trip = createMilestone(conn, milestoneInput.parse({ title: "Trip", domain_id: "my_life", kind: "travel", date_precision: "day", date_value: "2027-03-03", date_status: "proposed", visibility: "private" }));
    expect(viewMilestone(trip, TODAY).countdown).toBeNull();
    const bday = createMilestone(conn, milestoneInput.parse({ title: "Birthday", domain_id: "my_life", kind: "birthday", date_precision: "day", date_value: "2027-09-14", date_status: "confirmed", visibility: "private" }));
    expect(viewMilestone(bday, TODAY).countdown).toBe(286);
  });

  it("shows yearly milestones at their next occurrence", () => {
    createMilestone(conn, milestoneInput.parse({ title: "Anniversary", domain_id: "our_life", kind: "anniversary", date_precision: "day", date_value: "2024-05-10", date_status: "confirmed", recurs_annually: "on", visibility: "private" }));
    const up = upcomingMilestones(conn, TODAY);
    expect(up[0]).toMatchObject({ nextDate: "2027-05-10", years: 3, countdown: 159 });
  });
});

describe("persistence, backup and restore", () => {
  it("keeps records after the database is closed and reopened", () => {
    const g = createGoal(conn, goalForm({ title: "Persists" }));
    conn.close();
    conn = openDatabase(file);
    expect(goalWithProgress(conn, g.id)!.title).toBe("Persists");
  });

  it("round-trips a backup exactly, and never includes login details", () => {
    const g = createGoal(conn, goalForm({ title: "Parent" }));
    createGoal(conn, goalForm({ title: "Child", parent_id: g.id }));
    createTask(conn, taskForm({ goal_id: g.id }));
    const backup = exportBackup(conn);
    expect(JSON.stringify(backup)).not.toMatch(/password|scrypt/);
    wipeData(conn);
    expect(listTasks(conn, { view: "all" }, TODAY)).toHaveLength(0);
    const preview = previewBackup(conn, JSON.parse(JSON.stringify(backup)));
    expect(preview.counts.goals).toBe(2);
    restoreBackup(conn, JSON.parse(JSON.stringify(backup)), "test.json");
    expect(exportBackup(conn).tables.goals).toEqual(backup.tables.goals);
  });

  it("rejects a damaged or foreign file and changes nothing", () => {
    createGoal(conn, goalForm({ title: "Keep me" }));
    expect(() => restoreBackup(conn, { format: "something-else" }, "x")).toThrow();
    const bad = exportBackup(conn);
    (bad.tables.goals[0] as Record<string, unknown>).evil = "x";
    expect(() => restoreBackup(conn, bad, "x")).toThrow(/Unknown field/);
    const broken = exportBackup(conn);
    (broken.tables.goals[0] as Record<string, unknown>).parent_id = "goal_doesnotexist";
    expect(() => restoreBackup(conn, broken, "x")).toThrow();
    expect(exportBackup(conn).tables.goals.map((g) => g.title)).toEqual(["Keep me"]);
  });
});

describe("seed files", () => {
  it("loads the example seed, previews duplicates on a second run and never completes tasks", () => {
    const seed = exampleSeed as unknown as SeedFile;
    const first = previewSeed(conn, seed);
    expect(first.errors).toEqual([]);
    applySeed(conn, seed);
    const again = previewSeed(conn, seed);
    expect(again.newCounts.goals).toBe(0);
    expect(again.duplicates.length).toBeGreaterThan(0);
    expect(listTasks(conn, { view: "completed" }, TODAY)).toHaveLength(0);
  });

  it("validates the personal seed if one is present", () => {
    const p = path.join(__dirname, "..", "seed", "personal.json");
    if (!fs.existsSync(p)) return;
    const seed = JSON.parse(fs.readFileSync(p, "utf8")) as SeedFile;
    expect(previewSeed(conn, seed).errors).toEqual([]);
    applySeed(conn, seed);
    // Proposed targets stay proposed after loading.
    const proposed = conn.prepare("SELECT COUNT(*) AS n FROM goals WHERE target_approval = 'proposed'").get() as { n: number };
    expect(proposed.n).toBeGreaterThan(0);
    // Engagement and wedding are never stored as confirmed dates.
    const bad = conn
      .prepare("SELECT COUNT(*) AS n FROM milestones WHERE kind IN ('engagement','wedding') AND date_status = 'confirmed'")
      .get() as { n: number };
    expect(bad.n).toBe(0);
  });
});

describe("sign-in", () => {
  it("hashes the passphrase and validates sessions", () => {
    const u = createOwner(conn, "Owner", "a quiet long passphrase");
    expect(getOwner(conn)!.password_hash).not.toContain("quiet");
    expect(verifyPassword("a quiet long passphrase", getOwner(conn)!.password_hash)).toBe(true);
    expect(verifyPassword("wrong passphrase here", getOwner(conn)!.password_hash)).toBe(false);
    const { token } = createSession(conn, u.id);
    expect(userForSession(conn, token)?.id).toBe(u.id);
    expect(userForSession(conn, token + "x")).toBeNull();
    expect(() => createOwner(conn, "Another", "a quiet long passphrase")).toThrow();
  });
  it("refuses a short passphrase", () => {
    expect(() => createOwner(conn, "Owner", "short")).toThrow(/at least/);
  });
});

void getTask;
