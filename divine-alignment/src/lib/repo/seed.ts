// Seed files load starting content (goals, tasks, milestones, focus periods).
// The owner's real seed lives in seed/personal.json, which git ignores.
// Every record passes the same validation as a form entry, duplicates are detected
// and skipped, and nothing the owner already set is ever overwritten.

import type Database from "better-sqlite3";
import { goalInput, milestoneInput, taskInput } from "../validation";
import { getProfile, setSetting, type Profile } from "./settings";
import { createGoal, addGoalDependency } from "./goals";
import { createTask } from "./tasks";
import { createMilestone } from "./milestones";
import { getPeriod, upsertPeriod } from "./periods";
import { newId, nowStamp, ValidationError } from "./util";

export const SEED_FORMAT = "divine-alignment-seed";

type Loose = Record<string, string | number | boolean | null | undefined | string[]>;

export type SeedFile = {
  format: typeof SEED_FORMAT;
  version: 1;
  kind: "personal" | "example";
  label: string;
  year: number;
  profile?: Partial<Profile>;
  focusPeriods?: { period_key: string; title: string; focus: string }[];
  goals?: (Loose & { key: string; title: string; parent?: string; dependsOn?: string[] })[];
  tasks?: (Loose & { title: string; goal?: string })[];
  milestones?: (Loose & { title: string; goal?: string })[];
};

function asForm(o: Loose): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === null || v === undefined || Array.isArray(v)) continue;
    out[k] = typeof v === "boolean" ? (v ? "on" : "") : String(v);
  }
  return out;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export type SeedPreview = {
  label: string;
  kind: string;
  newCounts: { goals: number; tasks: number; milestones: number; focusPeriods: number };
  duplicates: string[];
  errors: string[];
};

function ownerFor(conn: Database.Database, seed: SeedFile): string {
  return getProfile(conn).ownerName || seed.profile?.ownerName || "Me";
}

function prepare(conn: Database.Database, seed: SeedFile) {
  if (seed?.format !== SEED_FORMAT || seed.version !== 1) throw new ValidationError("That is not a Divine Alignment seed file.");
  const owner = ownerFor(conn, seed);
  const errors: string[] = [];
  const duplicates: string[] = [];

  const goalExists = conn.prepare("SELECT 1 FROM goals WHERE year = ? AND domain_id = ? AND lower(trim(title)) = ? LIMIT 1");
  const taskExists = conn.prepare("SELECT 1 FROM tasks WHERE lower(trim(title)) = ? AND IFNULL(due_date,'') = ? LIMIT 1");
  const msExists = conn.prepare("SELECT 1 FROM milestones WHERE lower(trim(title)) = ? LIMIT 1");

  const goals: { key: string; parent?: string; dependsOn?: string[]; data: ReturnType<typeof goalInput.parse> }[] = [];
  const keys = new Set<string>();
  for (const g of seed.goals ?? []) {
    if (keys.has(g.key)) {
      errors.push(`Goal key "${g.key}" is used twice`);
      continue;
    }
    keys.add(g.key);
    const parsed = goalInput.safeParse(
      asForm({
        year: seed.year,
        level: "annual",
        target_precision: "unknown",
        goal_type: "milestone",
        progress_method: "tasks",
        target_approval: "not_applicable",
        priority: "Medium",
        owner,
        commitment: "individual",
        status: "Planned",
        visibility: "private",
        ...g,
      }),
    );
    if (!parsed.success) {
      errors.push(`Goal "${g.title}": ${parsed.error.issues[0]?.message}`);
      continue;
    }
    if (goalExists.get(parsed.data.year, parsed.data.domain_id, norm(parsed.data.title))) {
      duplicates.push(`Goal: ${parsed.data.title}`);
      continue;
    }
    goals.push({ key: g.key, parent: g.parent, dependsOn: g.dependsOn, data: parsed.data });
  }

  const tasks: { goal?: string; data: ReturnType<typeof taskInput.parse> }[] = [];
  for (const t of seed.tasks ?? []) {
    const parsed = taskInput.safeParse(asForm({ priority: "Medium", owner, status: "todo", recurrence: "none", visibility: "private", ...t }));
    if (!parsed.success) {
      errors.push(`Task "${t.title}": ${parsed.error.issues[0]?.message}`);
      continue;
    }
    // Seeds never arrive completed. Completion always needs the owner's own confirmation.
    if (parsed.data.status === "done") parsed.data.status = "todo";
    if (taskExists.get(norm(parsed.data.title), parsed.data.due_date ?? "")) {
      duplicates.push(`Task: ${parsed.data.title}`);
      continue;
    }
    tasks.push({ goal: t.goal, data: parsed.data });
  }

  const milestones: { goal?: string; completed?: boolean; data: ReturnType<typeof milestoneInput.parse> }[] = [];
  for (const m of seed.milestones ?? []) {
    const parsed = milestoneInput.safeParse(asForm({ visibility: "private", date_precision: "unknown", date_status: "to_be_decided", ...m, completed: undefined }));
    if (!parsed.success) {
      errors.push(`Milestone "${m.title}": ${parsed.error.issues[0]?.message}`);
      continue;
    }
    if (msExists.get(norm(parsed.data.title))) {
      duplicates.push(`Milestone: ${parsed.data.title}`);
      continue;
    }
    milestones.push({ goal: m.goal, completed: m.completed === true, data: parsed.data });
  }

  const periods = (seed.focusPeriods ?? []).filter((p) => {
    if (getPeriod(conn, p.period_key)) {
      duplicates.push(`Focus: ${p.period_key} (keeping yours)`);
      return false;
    }
    return true;
  });

  return { goals, tasks, milestones, periods, errors, duplicates };
}

export function previewSeed(conn: Database.Database, seed: SeedFile): SeedPreview {
  const p = prepare(conn, seed);
  return {
    label: seed.label,
    kind: seed.kind,
    newCounts: { goals: p.goals.length, tasks: p.tasks.length, milestones: p.milestones.length, focusPeriods: p.periods.length },
    duplicates: p.duplicates,
    errors: p.errors,
  };
}

export function applySeed(conn: Database.Database, seed: SeedFile): SeedPreview {
  const p = prepare(conn, seed);
  if (p.errors.length) throw new ValidationError(`The seed has problems: ${p.errors.slice(0, 3).join("; ")}`);
  const source = seed.kind === "personal" ? "seed_personal" : "seed_example";
  const summary: SeedPreview = {
    label: seed.label,
    kind: seed.kind,
    newCounts: { goals: p.goals.length, tasks: p.tasks.length, milestones: p.milestones.length, focusPeriods: p.periods.length },
    duplicates: p.duplicates,
    errors: [],
  };
  conn.transaction(() => {
    // Profile: only fill fields that are still empty. Never overwrite what the owner set.
    if (seed.profile) {
      const current = getProfile(conn);
      const merged: Record<string, unknown> = { ...current };
      for (const [k, v] of Object.entries(seed.profile)) {
        const cur = (current as Record<string, unknown>)[k];
        const empty = cur === "" || cur === undefined || (Array.isArray(cur) && cur.length === 0);
        if (empty || k === "editionYear") merged[k] = v;
      }
      setSetting(conn, "profile", merged);
    }

    const idByKey = new Map<string, string>();
    const pending = [...p.goals];
    // Parents before children. Keys pointing at goals that were skipped as duplicates resolve to the existing goal.
    const existingByKey = (key: string) => {
      const src = (seed.goals ?? []).find((g) => g.key === key);
      if (!src) return null;
      const row = conn
        .prepare("SELECT id FROM goals WHERE year = ? AND lower(trim(title)) = ? LIMIT 1")
        .get(seed.year, norm(String(src.title))) as { id: string } | undefined;
      return row?.id ?? null;
    };
    const resolve = (key?: string) => (key ? (idByKey.get(key) ?? existingByKey(key)) : null);
    let guard = pending.length + 1;
    while (pending.length && guard-- > 0) {
      for (let i = 0; i < pending.length; i++) {
        const g = pending[i];
        if (g.parent && !idByKey.has(g.parent) && pending.some((x) => x.key === g.parent)) continue;
        const created = createGoal(conn, { ...g.data, parent_id: resolve(g.parent) }, source);
        idByKey.set(g.key, created.id);
        pending.splice(i--, 1);
      }
    }
    for (const g of p.goals) for (const dep of g.dependsOn ?? []) {
      const a = idByKey.get(g.key);
      const b = resolve(dep);
      if (a && b) addGoalDependency(conn, a, b);
    }
    for (const t of p.tasks) createTask(conn, { ...t.data, goal_id: resolve(t.goal) }, source);
    for (const m of p.milestones) {
      const created = createMilestone(conn, { ...m.data, linked_goal_id: resolve(m.goal) }, source);
      if (m.completed) conn.prepare("UPDATE milestones SET completed_at = ? WHERE id = ?").run(nowStamp(), created.id);
    }
    for (const fp of p.periods) upsertPeriod(conn, fp, source);
    conn
      .prepare("INSERT INTO import_records (id, source_name, source_kind, imported_at, record_counts, notes) VALUES (?, ?, ?, ?, ?, ?)")
      .run(
        newId("imp"),
        seed.label,
        source,
        nowStamp(),
        JSON.stringify({ goals: p.goals.length, tasks: p.tasks.length, milestones: p.milestones.length, focusPeriods: p.periods.length }),
        p.duplicates.length ? `Skipped ${p.duplicates.length} duplicate(s)` : "",
      );
  })();
  return summary;
}
