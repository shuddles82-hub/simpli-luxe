import type Database from "better-sqlite3";
import { computeGoalProgress, type ProgressResult } from "../progress";
import type { GoalInput } from "../validation";
import type { Goal, GoalWithProgress, Task } from "./types";
import { newId, nowStamp, NotFoundError, ValidationError } from "./util";

export function getGoal(conn: Database.Database, id: string): Goal | undefined {
  return conn.prepare("SELECT * FROM goals WHERE id = ?").get(id) as Goal | undefined;
}

export function listAllGoals(conn: Database.Database): Goal[] {
  return conn.prepare("SELECT * FROM goals ORDER BY sort_order, created_at").all() as Goal[];
}

/**
 * Computes progress for every goal in one pass. Sub-goal roll-ups use memoization
 * and a visiting set, so a bad parent chain can never loop forever.
 */
export function goalsWithProgress(conn: Database.Database): GoalWithProgress[] {
  const goals = listAllGoals(conn);
  const tasks = conn
    .prepare("SELECT goal_id, status, archived_at FROM tasks WHERE goal_id IS NOT NULL")
    .all() as Pick<Task, "goal_id" | "status" | "archived_at">[];
  const tasksByGoal = new Map<string, typeof tasks>();
  for (const t of tasks) tasksByGoal.set(t.goal_id!, [...(tasksByGoal.get(t.goal_id!) ?? []), t]);
  const children = new Map<string, Goal[]>();
  for (const g of goals) {
    if (g.parent_id && !g.archived_at) children.set(g.parent_id, [...(children.get(g.parent_id) ?? []), g]);
  }
  const memo = new Map<string, ProgressResult>();
  const visiting = new Set<string>();
  const calc = (g: Goal): ProgressResult => {
    const hit = memo.get(g.id);
    if (hit) return hit;
    if (visiting.has(g.id)) return { value: null, method: g.progress_method, isManual: false, isReflective: false, note: "Circular sub-goal link" };
    visiting.add(g.id);
    const kids = (children.get(g.id) ?? []).map(calc);
    const r = computeGoalProgress(g, tasksByGoal.get(g.id) ?? [], kids);
    visiting.delete(g.id);
    memo.set(g.id, r);
    return r;
  };
  return goals.map((g) => ({
    ...g,
    progress: calc(g),
    childCount: (children.get(g.id) ?? []).length,
    taskCount: (tasksByGoal.get(g.id) ?? []).filter((t) => t.status !== "cancelled" && !t.archived_at).length,
  }));
}

export function goalWithProgress(conn: Database.Database, id: string): GoalWithProgress | undefined {
  return goalsWithProgress(conn).find((g) => g.id === id);
}

function descendantIds(conn: Database.Database, id: string): Set<string> {
  const rows = conn
    .prepare(
      `WITH RECURSIVE d(id) AS (SELECT id FROM goals WHERE parent_id = ?
       UNION SELECT g.id FROM goals g JOIN d ON g.parent_id = d.id) SELECT id FROM d`,
    )
    .all(id) as { id: string }[];
  return new Set(rows.map((r) => r.id));
}

function assertParent(conn: Database.Database, goalId: string | null, parentId: string | null) {
  if (!parentId) return;
  if (!getGoal(conn, parentId)) throw new ValidationError("The parent goal no longer exists");
  if (goalId && (parentId === goalId || descendantIds(conn, goalId).has(parentId))) {
    throw new ValidationError("A goal cannot sit under itself or one of its own sub-goals");
  }
}

function completionFields(prev: Goal | undefined, status: string, now: string) {
  if (status === "Completed") return { completed_at: prev?.completed_at ?? now };
  return { completed_at: null };
}

export function createGoal(conn: Database.Database, input: GoalInput, source = "user"): Goal {
  assertParent(conn, null, input.parent_id);
  const now = nowStamp();
  const id = newId("goal");
  const row = {
    id,
    ...input,
    target_approved_at: input.target_approval === "approved" ? now : null,
    status_before_archive: null,
    sort_order: 0,
    source,
    created_at: now,
    updated_at: now,
    archived_at: input.status === "Archived" ? now : null,
    ...completionFields(undefined, input.status, now),
  };
  conn
    .prepare(
      `INSERT INTO goals (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row)
        .map((k) => "@" + k)
        .join(", ")})`,
    )
    .run(row);
  return getGoal(conn, id)!;
}

export function updateGoal(conn: Database.Database, id: string, input: GoalInput): Goal {
  const prev = getGoal(conn, id);
  if (!prev) throw new NotFoundError("Goal not found");
  assertParent(conn, id, input.parent_id);
  const now = nowStamp();
  const approvalChanged = prev.target_approval !== input.target_approval;
  // Changing a numerical target after approval sends it back to proposed, so approval always means "this exact number".
  const targetChanged = prev.target_value !== input.target_value && prev.target_approval === "approved" && !approvalChanged;
  const target_approval = targetChanged ? "proposed" : input.target_approval;
  const row = {
    ...input,
    target_approval,
    target_approved_at: target_approval === "approved" ? (approvalChanged ? now : prev.target_approved_at) : null,
    archived_at: input.status === "Archived" ? (prev.archived_at ?? now) : null,
    status_before_archive: input.status === "Archived" ? (prev.status_before_archive ?? prev.status) : null,
    updated_at: now,
    ...completionFields(prev, input.status, now),
    id,
  };
  conn
    .prepare(
      `UPDATE goals SET ${Object.keys(row)
        .filter((k) => k !== "id")
        .map((k) => `${k} = @${k}`)
        .join(", ")} WHERE id = @id`,
    )
    .run(row);
  return getGoal(conn, id)!;
}

export function setGoalStatus(conn: Database.Database, id: string, status: Goal["status"]): Goal {
  const prev = getGoal(conn, id);
  if (!prev) throw new NotFoundError("Goal not found");
  const now = nowStamp();
  if (status === "Archived") {
    conn
      .prepare(
        "UPDATE goals SET status = 'Archived', status_before_archive = ?, archived_at = ?, updated_at = ? WHERE id = ?",
      )
      .run(prev.status === "Archived" ? prev.status_before_archive : prev.status, now, now, id);
  } else {
    conn
      .prepare(
        "UPDATE goals SET status = ?, completed_at = ?, archived_at = NULL, status_before_archive = NULL, updated_at = ? WHERE id = ?",
      )
      .run(status, status === "Completed" ? (prev.completed_at ?? now) : null, now, id);
  }
  return getGoal(conn, id)!;
}

export function restoreGoal(conn: Database.Database, id: string): Goal {
  const prev = getGoal(conn, id);
  if (!prev) throw new NotFoundError("Goal not found");
  return setGoalStatus(conn, id, (prev.status_before_archive as Goal["status"]) || "Planned");
}

export function approveTarget(conn: Database.Database, id: string): Goal {
  const g = getGoal(conn, id);
  if (!g) throw new NotFoundError("Goal not found");
  if (g.target_value === null) throw new ValidationError("Set a target value before approving it");
  const now = nowStamp();
  conn.prepare("UPDATE goals SET target_approval = 'approved', target_approved_at = ?, updated_at = ? WHERE id = ?").run(now, now, id);
  return getGoal(conn, id)!;
}

export function recordActual(conn: Database.Database, id: string, actual: number | null): Goal {
  if (!getGoal(conn, id)) throw new NotFoundError("Goal not found");
  conn.prepare("UPDATE goals SET actual_value = ?, updated_at = ? WHERE id = ?").run(actual, nowStamp(), id);
  return getGoal(conn, id)!;
}

export function deleteGoal(conn: Database.Database, id: string): void {
  conn.prepare("DELETE FROM goals WHERE id = ?").run(id);
}

export function goalDependencies(conn: Database.Database, id: string) {
  const dependsOn = conn
    .prepare("SELECT g.id, g.title, g.status FROM goal_dependencies d JOIN goals g ON g.id = d.depends_on_id WHERE d.goal_id = ?")
    .all(id) as Pick<Goal, "id" | "title" | "status">[];
  const blocking = conn
    .prepare("SELECT g.id, g.title, g.status FROM goal_dependencies d JOIN goals g ON g.id = d.goal_id WHERE d.depends_on_id = ?")
    .all(id) as Pick<Goal, "id" | "title" | "status">[];
  return { dependsOn, blocking };
}

function dependsTransitively(conn: Database.Database, from: string, target: string): boolean {
  const row = conn
    .prepare(
      `WITH RECURSIVE r(id) AS (SELECT depends_on_id FROM goal_dependencies WHERE goal_id = ?
       UNION SELECT d.depends_on_id FROM goal_dependencies d JOIN r ON d.goal_id = r.id)
       SELECT 1 AS hit FROM r WHERE id = ? LIMIT 1`,
    )
    .get(from, target);
  return !!row;
}

export function addGoalDependency(conn: Database.Database, goalId: string, dependsOnId: string) {
  if (goalId === dependsOnId) throw new ValidationError("A goal cannot depend on itself");
  if (!getGoal(conn, goalId) || !getGoal(conn, dependsOnId)) throw new NotFoundError("Goal not found");
  if (dependsTransitively(conn, dependsOnId, goalId)) throw new ValidationError("That would create a circular dependency");
  conn.prepare("INSERT OR IGNORE INTO goal_dependencies (goal_id, depends_on_id) VALUES (?, ?)").run(goalId, dependsOnId);
}

export function removeGoalDependency(conn: Database.Database, goalId: string, dependsOnId: string) {
  conn.prepare("DELETE FROM goal_dependencies WHERE goal_id = ? AND depends_on_id = ?").run(goalId, dependsOnId);
}
