import type Database from "better-sqlite3";
import { addDays, endOfWeek, startOfWeek, weekKey } from "../dates";
import { nextDueDate } from "../planning";
import type { TaskInput } from "../validation";
import type { Task, TaskWithGoal } from "./types";
import { getGoal } from "./goals";
import { newId, nowStamp, NotFoundError, ValidationError } from "./util";

const OPEN = "('todo','in_progress','waiting','needs_decision')";

const SELECT_WITH_GOAL = `
  SELECT t.*, g.title AS goal_title,
    (SELECT COUNT(*) FROM task_dependencies d JOIN tasks x ON x.id = d.depends_on_id
      WHERE d.task_id = t.id AND x.status NOT IN ('done','cancelled')) AS blocked_by
  FROM tasks t LEFT JOIN goals g ON g.id = t.goal_id`;

export function getTask(conn: Database.Database, id: string): Task | undefined {
  return conn.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Task | undefined;
}

export type TaskView = "today" | "week" | "upcoming" | "overdue" | "board" | "completed" | "all";

export type TaskFilters = { view: TaskView; owner?: string; domain?: string; q?: string; goal?: string };

export function listTasks(conn: Database.Database, f: TaskFilters, today: string): TaskWithGoal[] {
  const where: string[] = ["t.archived_at IS NULL"];
  const params: Record<string, string> = { today };
  switch (f.view) {
    case "today":
      where.push(`t.status IN ${OPEN} AND (t.today_focus = @today OR t.due_date <= @today)`);
      break;
    case "week":
      where.push(`t.status IN ${OPEN} AND ((t.due_date BETWEEN @ws AND @we) OR t.week_priority = @wk)`);
      params.ws = startOfWeek(today);
      params.we = endOfWeek(today);
      params.wk = weekKey(today);
      break;
    case "upcoming":
      where.push(`t.status IN ${OPEN} AND t.due_date > @today AND t.due_date <= @horizon`);
      params.horizon = addDays(today, 60);
      break;
    case "overdue":
      where.push(`t.status IN ${OPEN} AND t.due_date < @today`);
      break;
    case "completed":
      where.push("t.status = 'done'");
      break;
    case "board":
      where.push("t.status <> 'cancelled' AND (t.status <> 'done' OR t.completed_at >= @recent)");
      params.recent = addDays(today, -14);
      break;
    case "all":
      break;
  }
  if (f.owner) {
    where.push("t.owner = @owner");
    params.owner = f.owner;
  }
  if (f.domain) {
    where.push("t.domain_id = @domain");
    params.domain = f.domain;
  }
  if (f.goal) {
    where.push("t.goal_id = @goal");
    params.goal = f.goal;
  }
  if (f.q) {
    where.push("(t.title LIKE @q ESCAPE '\\' OR t.notes LIKE @q ESCAPE '\\')");
    params.q = `%${f.q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  }
  const order =
    f.view === "completed"
      ? "t.completed_at DESC"
      : "CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date, CASE t.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, t.created_at";
  return conn.prepare(`${SELECT_WITH_GOAL} WHERE ${where.join(" AND ")} ORDER BY ${order}`).all(params) as TaskWithGoal[];
}

export function tasksForGoal(conn: Database.Database, goalId: string): TaskWithGoal[] {
  return conn
    .prepare(`${SELECT_WITH_GOAL} WHERE t.goal_id = ? AND t.archived_at IS NULL ORDER BY t.status = 'done', t.due_date IS NULL, t.due_date`)
    .all(goalId) as TaskWithGoal[];
}

export function openTasksForPlanning(conn: Database.Database) {
  return conn
    .prepare(`SELECT id, title, due_date, priority, status FROM tasks WHERE archived_at IS NULL AND status IN ${OPEN}`)
    .all() as Pick<Task, "id" | "title" | "due_date" | "priority" | "status">[];
}

function checkGoal(conn: Database.Database, goalId: string | null) {
  if (goalId && !getGoal(conn, goalId)) throw new ValidationError("The linked goal no longer exists");
}

export function createTask(conn: Database.Database, input: TaskInput, source = "user"): Task {
  checkGoal(conn, input.goal_id);
  const now = nowStamp();
  const id = newId("task");
  const row = {
    id,
    ...input,
    recurrence_parent_id: null,
    week_priority: null,
    today_focus: null,
    sort_order: 0,
    source,
    created_at: now,
    updated_at: now,
    completed_at: input.status === "done" ? now : null,
    archived_at: null,
  };
  conn
    .prepare(`INSERT INTO tasks (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map((k) => "@" + k).join(", ")})`)
    .run(row);
  return getTask(conn, id)!;
}

export function updateTask(conn: Database.Database, id: string, input: TaskInput, today: string): Task {
  const prev = getTask(conn, id);
  if (!prev) throw new NotFoundError("Task not found");
  checkGoal(conn, input.goal_id);
  return conn.transaction(() => {
    const now = nowStamp();
    const becameDone = prev.status !== "done" && input.status === "done";
    const row = {
      ...input,
      updated_at: now,
      completed_at: input.status === "done" ? (prev.completed_at ?? now) : null,
      id,
    };
    conn
      .prepare(`UPDATE tasks SET ${Object.keys(row).filter((k) => k !== "id").map((k) => `${k} = @${k}`).join(", ")} WHERE id = @id`)
      .run(row);
    if (becameDone) spawnNextOccurrence(conn, id, today);
    return getTask(conn, id)!;
  })();
}

/** Completing a repeating task creates the next one. The completed one stays as history. */
function spawnNextOccurrence(conn: Database.Database, id: string, today: string): Task | null {
  const t = getTask(conn, id)!;
  const next = nextDueDate(t.due_date, t.recurrence, today);
  if (!next) return null;
  const existing = conn.prepare("SELECT id FROM tasks WHERE recurrence_parent_id = ? LIMIT 1").get(id);
  if (existing) return null;
  const now = nowStamp();
  const nid = newId("task");
  conn
    .prepare(
      `INSERT INTO tasks (id, title, goal_id, domain_id, category, due_date, priority, owner, status, effort, notes,
        recurrence, recurrence_parent_id, visibility, sort_order, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(nid, t.title, t.goal_id, t.domain_id, t.category, next, t.priority, t.owner, t.effort, t.notes, t.recurrence, id,
      t.visibility, t.sort_order, t.source, now, now);
  // The repeat moves forward on the new task, so the finished one no longer repeats.
  conn.prepare("UPDATE tasks SET recurrence = 'none' WHERE id = ?").run(id);
  conn.prepare("UPDATE tasks SET recurrence = ? WHERE id = ?").run(t.recurrence, nid);
  return getTask(conn, nid)!;
}

/** Only ever called from an explicit user action. Nothing in the app completes a task on its own. */
export function setTaskStatus(conn: Database.Database, id: string, status: Task["status"], today: string): Task {
  const prev = getTask(conn, id);
  if (!prev) throw new NotFoundError("Task not found");
  return conn.transaction(() => {
    const now = nowStamp();
    conn
      .prepare("UPDATE tasks SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?")
      .run(status, status === "done" ? (prev.completed_at ?? now) : null, now, id);
    if (status === "done" && prev.status !== "done") spawnNextOccurrence(conn, id, today);
    return getTask(conn, id)!;
  })();
}

export function archiveTask(conn: Database.Database, id: string) {
  conn.prepare("UPDATE tasks SET archived_at = ?, updated_at = ? WHERE id = ?").run(nowStamp(), nowStamp(), id);
}
export function restoreTask(conn: Database.Database, id: string) {
  conn.prepare("UPDATE tasks SET archived_at = NULL, updated_at = ? WHERE id = ?").run(nowStamp(), id);
}
export function deleteTask(conn: Database.Database, id: string) {
  conn.prepare("DELETE FROM tasks WHERE id = ?").run(id);
}

export const TOP_LIMIT = 3;

/** Toggle a task in the day's three or the week's three. Refuses a fourth. */
export function toggleFocus(conn: Database.Database, id: string, kind: "today" | "week", today: string): { ok: boolean; message?: string } {
  const t = getTask(conn, id);
  if (!t) throw new NotFoundError("Task not found");
  const col = kind === "today" ? "today_focus" : "week_priority";
  const key = kind === "today" ? today : weekKey(today);
  if (t[col] === key) {
    conn.prepare(`UPDATE tasks SET ${col} = NULL, updated_at = ? WHERE id = ?`).run(nowStamp(), id);
    return { ok: true };
  }
  const { n } = conn
    .prepare(`SELECT COUNT(*) AS n FROM tasks WHERE ${col} = ? AND archived_at IS NULL AND status IN ${OPEN}`)
    .get(key) as { n: number };
  if (n >= TOP_LIMIT) {
    return { ok: false, message: kind === "today" ? "Today already has three. Release one first." : "This week already has three priorities. Release one first." };
  }
  conn.prepare(`UPDATE tasks SET ${col} = ?, updated_at = ? WHERE id = ?`).run(key, nowStamp(), id);
  return { ok: true };
}

export function focusTasks(conn: Database.Database, kind: "today" | "week", today: string): TaskWithGoal[] {
  const col = kind === "today" ? "t.today_focus" : "t.week_priority";
  const key = kind === "today" ? today : weekKey(today);
  return conn
    .prepare(`${SELECT_WITH_GOAL} WHERE ${col} = ? AND t.archived_at IS NULL AND t.status <> 'cancelled' ORDER BY t.status = 'done', t.priority`)
    .all(key) as TaskWithGoal[];
}

export function recentlyCompleted(conn: Database.Database, sinceISO: string) {
  const tasks = conn
    .prepare("SELECT id, title, completed_at, 'task' AS type FROM tasks WHERE status = 'done' AND completed_at >= ? ORDER BY completed_at DESC LIMIT 8")
    .all(sinceISO) as { id: string; title: string; completed_at: string; type: "task" }[];
  const goals = conn
    .prepare("SELECT id, title, completed_at, 'goal' AS type FROM goals WHERE status = 'Completed' AND completed_at >= ? ORDER BY completed_at DESC LIMIT 8")
    .all(sinceISO) as { id: string; title: string; completed_at: string; type: "goal" }[];
  return [...goals, ...tasks].sort((a, b) => (a.completed_at < b.completed_at ? 1 : -1)).slice(0, 8);
}

export function taskDependencies(conn: Database.Database, id: string) {
  return conn
    .prepare("SELECT t.id, t.title, t.status FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_id WHERE d.task_id = ?")
    .all(id) as Pick<Task, "id" | "title" | "status">[];
}

export function addTaskDependency(conn: Database.Database, taskId: string, dependsOnId: string) {
  if (taskId === dependsOnId) throw new ValidationError("A task cannot depend on itself");
  if (!getTask(conn, taskId) || !getTask(conn, dependsOnId)) throw new NotFoundError("Task not found");
  const loop = conn
    .prepare(
      `WITH RECURSIVE r(id) AS (SELECT depends_on_id FROM task_dependencies WHERE task_id = ?
       UNION SELECT d.depends_on_id FROM task_dependencies d JOIN r ON d.task_id = r.id) SELECT 1 FROM r WHERE id = ? LIMIT 1`,
    )
    .get(dependsOnId, taskId);
  if (loop) throw new ValidationError("That would create a circular dependency");
  conn.prepare("INSERT OR IGNORE INTO task_dependencies (task_id, depends_on_id) VALUES (?, ?)").run(taskId, dependsOnId);
}

export function removeTaskDependency(conn: Database.Database, taskId: string, dependsOnId: string) {
  conn.prepare("DELETE FROM task_dependencies WHERE task_id = ? AND depends_on_id = ?").run(taskId, dependsOnId);
}

export function upcomingDeadlines(conn: Database.Database, today: string, days = 14) {
  return conn
    .prepare(
      `${SELECT_WITH_GOAL} WHERE t.archived_at IS NULL AND t.status IN ${OPEN} AND t.due_date IS NOT NULL
       AND t.due_date <= ? ORDER BY t.due_date, t.priority LIMIT 12`,
    )
    .all(addDays(today, days)) as TaskWithGoal[];
}

export function taskCounts(conn: Database.Database, today: string) {
  return conn
    .prepare(
      `SELECT
        SUM(CASE WHEN status IN ${OPEN} AND due_date < @today THEN 1 ELSE 0 END) AS overdue,
        SUM(CASE WHEN status IN ${OPEN} THEN 1 ELSE 0 END) AS open,
        SUM(CASE WHEN status = 'needs_decision' THEN 1 ELSE 0 END) AS decisions
       FROM tasks WHERE archived_at IS NULL`,
    )
    .get({ today }) as { overdue: number | null; open: number | null; decisions: number | null };
}
