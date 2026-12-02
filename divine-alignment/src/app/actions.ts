"use server";

// Every change to data goes through these server actions. Each one checks the
// session first, validates input, and never trusts ids or paths from the browser.

import fs from "node:fs";
import path from "node:path";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, dataDir } from "@/lib/db";
import {
  clearLoginFailures,
  endSession,
  loginBlockedFor,
  recordLoginFailure,
  requireOwner,
  startSession,
} from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { GOAL_STATUSES, TASK_STATUSES } from "@/lib/constants";
import { fieldErrors, formToObject, goalInput, milestoneInput, taskInput } from "@/lib/validation";
import { getProfile, setSetting, WIDGETS, type Profile, type WidgetConfig } from "@/lib/repo/settings";
import {
  addGoalDependency,
  approveTarget,
  createGoal,
  deleteGoal,
  recordActual,
  removeGoalDependency,
  restoreGoal,
  setGoalStatus,
  updateGoal,
} from "@/lib/repo/goals";
import {
  addTaskDependency,
  archiveTask,
  createTask,
  deleteTask,
  removeTaskDependency,
  restoreTask,
  setTaskStatus,
  toggleFocus,
  updateTask,
} from "@/lib/repo/tasks";
import { archiveMilestone, createMilestone, deleteMilestone, setMilestoneCompleted, updateMilestone } from "@/lib/repo/milestones";
import { upsertPeriod } from "@/lib/repo/periods";
import { changePassphrase, createOwner, getOwner, ownerExists, verifyPassword } from "@/lib/repo/users";
import { exportBackup, previewBackup, restoreBackup, wipeData } from "@/lib/repo/backup";
import { applySeed, previewSeed, type SeedFile } from "@/lib/repo/seed";
import { NotFoundError, ValidationError } from "@/lib/repo/util";

export type FormState =
  | { ok?: boolean; message?: string; errors?: Record<string, string>; data?: unknown; values?: Record<string, string> }
  | undefined;

const ID = /^[a-z]+_[a-z0-9]{16}$/;
function idFrom(fd: FormData, key = "id"): string {
  const v = String(fd.get(key) ?? "");
  if (!ID.test(v)) throw new ValidationError("Invalid reference");
  return v;
}
function safeBack(fd: FormData, fallback = "/"): string {
  const b = String(fd.get("back") ?? "");
  return b.startsWith("/") && !b.startsWith("//") && !b.includes("\\") ? b : fallback;
}
function withNotice(back: string, notice: string) {
  const u = new URL(back, "http://local");
  u.searchParams.set("notice", notice);
  return u.pathname + u.search;
}
function today() {
  return todayISO(getProfile(db()).timezone);
}
function refresh() {
  revalidatePath("/", "layout");
}
function failure(e: unknown): FormState {
  if (e instanceof ValidationError || e instanceof NotFoundError) return { message: e.message };
  console.error("Action failed", e instanceof Error ? e.message : "unknown error");
  return { message: "Something went wrong. Nothing was changed." };
}

/* Sign-in */

export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  const conn = db();
  if (ownerExists(conn)) redirect("/login");
  const name = String(fd.get("name") ?? "");
  const pass = String(fd.get("passphrase") ?? "");
  if (pass !== String(fd.get("confirm") ?? "")) return { errors: { confirm: "The passphrases do not match." }, values: { name } };
  try {
    const user = createOwner(conn, name, pass);
    const profile = getProfile(conn);
    setSetting(conn, "profile", { ...profile, ownerName: profile.ownerName || user.display_name, owners: profile.owners.length ? profile.owners : [user.display_name] });
    await startSession(user.id);
  } catch (e) {
    return { ...failure(e), values: { name } };
  }
  redirect("/settings/data?welcome=1");
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  const key = h.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const wait = loginBlockedFor(key);
  if (wait > 0) return { message: `Too many attempts. Try again in ${Math.ceil(wait / 60000)} minute(s).` };
  const owner = getOwner(db());
  if (!owner) redirect("/setup");
  if (!verifyPassword(String(fd.get("passphrase") ?? ""), owner.password_hash)) {
    recordLoginFailure(key);
    return { message: "That passphrase did not match." };
  }
  clearLoginFailures(key);
  await startSession(owner.id);
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

/* Goals */

export async function saveGoalAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = goalInput.safeParse(formToObject(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields.", values: formToObject(fd) };
  let id: string;
  try {
    const existing = fd.get("id") ? idFrom(fd) : null;
    id = existing ? updateGoal(db(), existing, parsed.data).id : createGoal(db(), parsed.data).id;
  } catch (e) {
    return { ...failure(e), values: formToObject(fd) };
  }
  refresh();
  redirect(`/goals/${id}?notice=saved`);
}

export async function goalStatusAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const status = String(fd.get("status"));
  if (fd.get("restore") === "1") restoreGoal(db(), id);
  else if ((GOAL_STATUSES as readonly string[]).includes(status)) setGoalStatus(db(), id, status as (typeof GOAL_STATUSES)[number]);
  refresh();
  redirect(safeBack(fd, `/goals/${id}`));
}

export async function approveTargetAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  let notice = "approved";
  try {
    approveTarget(db(), id);
  } catch (e) {
    notice = e instanceof Error ? e.message : "error";
  }
  refresh();
  redirect(withNotice(safeBack(fd, `/goals/${id}`), notice));
}

export async function recordActualAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const raw = String(fd.get("actual") ?? "").replace(/[$,\s]/g, "");
  const n = raw === "" ? null : Number(raw);
  if (n !== null && !Number.isFinite(n)) redirect(withNotice(`/goals/${id}`, "Enter a number"));
  recordActual(db(), id, n);
  refresh();
  redirect(withNotice(`/goals/${id}`, "Recorded"));
}

export async function deleteGoalAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  if (fd.get("confirm") !== "yes") redirect(`/goals/${id}`);
  deleteGoal(db(), id);
  refresh();
  redirect("/goals?notice=deleted");
}

export async function goalDependencyAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const other = idFrom(fd, "other");
  let notice = "saved";
  try {
    if (fd.get("op") === "remove") removeGoalDependency(db(), id, other);
    else addGoalDependency(db(), id, other);
  } catch (e) {
    notice = e instanceof Error ? e.message : "error";
  }
  refresh();
  redirect(withNotice(`/goals/${id}`, notice));
}

/* Tasks */

export async function saveTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = taskInput.safeParse(formToObject(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields.", values: formToObject(fd) };
  try {
    const existing = fd.get("id") ? idFrom(fd) : null;
    if (existing) updateTask(db(), existing, parsed.data, today());
    else createTask(db(), parsed.data);
  } catch (e) {
    return failure(e);
  }
  refresh();
  redirect(withNotice(safeBack(fd, "/tasks"), "saved"));
}

export async function taskStatusAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const status = String(fd.get("status"));
  if (TASK_STATUSES.some((s) => s.id === status)) setTaskStatus(db(), id, status as (typeof TASK_STATUSES)[number]["id"], today());
  refresh();
  redirect(safeBack(fd, "/tasks"));
}

export async function toggleFocusAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const kind = fd.get("kind") === "week" ? "week" : "today";
  const r = toggleFocus(db(), id, kind, today());
  refresh();
  const back = safeBack(fd, "/tasks");
  redirect(r.ok ? back : withNotice(back, r.message!));
}

export async function taskArchiveAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  if (fd.get("op") === "restore") restoreTask(db(), id);
  else if (fd.get("op") === "delete" && fd.get("confirm") === "yes") deleteTask(db(), id);
  else archiveTask(db(), id);
  refresh();
  redirect(safeBack(fd, "/tasks"));
}

export async function taskDependencyAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const other = idFrom(fd, "other");
  let notice = "saved";
  try {
    if (fd.get("op") === "remove") removeTaskDependency(db(), id, other);
    else addTaskDependency(db(), id, other);
  } catch (e) {
    notice = e instanceof Error ? e.message : "error";
  }
  refresh();
  redirect(withNotice(`/tasks/${id}`, notice));
}

/* Milestones */

export async function saveMilestoneAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = milestoneInput.safeParse(formToObject(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields.", values: formToObject(fd) };
  try {
    const existing = fd.get("id") ? idFrom(fd) : null;
    if (existing) updateMilestone(db(), existing, parsed.data);
    else createMilestone(db(), parsed.data);
  } catch (e) {
    return failure(e);
  }
  refresh();
  redirect("/milestones?notice=saved");
}

export async function milestoneStateAction(fd: FormData) {
  await requireOwner();
  const id = idFrom(fd);
  const op = String(fd.get("op"));
  if (op === "complete") setMilestoneCompleted(db(), id, true);
  if (op === "reopen") setMilestoneCompleted(db(), id, false);
  if (op === "archive") archiveMilestone(db(), id, true);
  if (op === "restore") archiveMilestone(db(), id, false);
  if (op === "delete" && fd.get("confirm") === "yes") deleteMilestone(db(), id);
  refresh();
  redirect(safeBack(fd, "/milestones"));
}

/* Focus periods */

export async function savePeriodAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  try {
    upsertPeriod(db(), {
      period_key: String(fd.get("period_key") ?? "").trim(),
      title: String(fd.get("title") ?? ""),
      focus: String(fd.get("focus") ?? ""),
    });
  } catch (e) {
    return failure(e);
  }
  refresh();
  return { ok: true, message: "Focus saved." };
}

/* Settings */

export async function saveProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const conn = db();
  const current = getProfile(conn);
  const text = (k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
  const year = Number(fd.get("editionYear"));
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return { errors: { editionYear: "Enter a four-digit year." } };
  const tz = text("timezone", 60) || "America/Detroit";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    return { errors: { timezone: "That time zone is not recognized. Example: America/Detroit" } };
  }
  const limit = Number(fd.get("weeklyTaskLimit"));
  const owners = text("owners", 400)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  const next: Profile = {
    ...current,
    ownerName: text("ownerName", 60) || current.ownerName,
    appName: text("appName", 60) || "Divine Alignment",
    editionYear: year,
    editionTitle: text("editionTitle", 80),
    milestoneLabel: text("milestoneLabel", 60),
    theme: text("theme", 80),
    tagline: text("tagline", 120),
    supportingPhrase: text("supportingPhrase", 120),
    principles: text("principles", 200).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8),
    affirmation: text("affirmation", 600),
    scriptureRef: text("scriptureRef", 80),
    scriptureText: text("scriptureText", 600),
    timezone: tz,
    owners: owners.length ? owners : current.owners,
    weeklyTaskLimit: Number.isInteger(limit) && limit > 0 && limit < 200 ? limit : current.weeklyTaskLimit,
  };
  setSetting(conn, "profile", next);
  refresh();
  return { ok: true, message: "Saved." };
}

export async function saveWidgetsAction(fd: FormData) {
  await requireOwner();
  const order = String(fd.get("order") ?? "").split(",");
  const known = new Set<string>(WIDGETS.map((w) => w.id));
  const seen = new Set<string>();
  const config: WidgetConfig = [];
  for (const id of order) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    config.push({ id: id as WidgetConfig[number]["id"], visible: fd.get(`visible_${id}`) === "on" });
  }
  for (const w of WIDGETS) if (!seen.has(w.id)) config.push({ id: w.id, visible: true });
  setSetting(db(), "dashboard_widgets", config);
  refresh();
  redirect("/settings?notice=Dashboard%20saved");
}

export async function changePassphraseAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireOwner();
  const next = String(fd.get("next") ?? "");
  if (next !== String(fd.get("confirm") ?? "")) return { errors: { confirm: "The new passphrases do not match." } };
  try {
    changePassphrase(db(), user.id, String(fd.get("current") ?? ""), next);
    await startSession(user.id);
  } catch (e) {
    return failure(e);
  }
  return { ok: true, message: "Passphrase changed. Other signed-in sessions were signed out." };
}

/* Seeds, backup, restore, delete */

function readSeed(which: string): SeedFile {
  const file = which === "personal" ? "personal.json" : which === "example" ? "example.json" : null;
  if (!file) throw new ValidationError("Unknown seed");
  const p = path.join(process.cwd(), "seed", file);
  if (!fs.existsSync(p)) throw new ValidationError(which === "personal" ? "No personal seed file found at seed/personal.json." : "Seed file missing.");
  return JSON.parse(fs.readFileSync(p, "utf8")) as SeedFile;
}

export async function seedAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const which = String(fd.get("which") ?? "");
  try {
    const seed = readSeed(which);
    if (fd.get("apply") !== "1") return { ok: true, data: { which, preview: previewSeed(db(), seed) } };
    const result = applySeed(db(), seed);
    refresh();
    const c = result.newCounts;
    return {
      ok: true,
      message: `Loaded ${c.goals} goals, ${c.tasks} tasks, ${c.milestones} milestones and ${c.focusPeriods} focus periods.${
        result.duplicates.length ? ` Skipped ${result.duplicates.length} already present.` : ""
      }`,
    };
  } catch (e) {
    return failure(e);
  }
}

function safetyCopy(label: string): string {
  const dir = path.join(dataDir(), "backups");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, `${label}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify(exportBackup(db())), { mode: 0o600 });
  return path.relative(process.cwd(), file);
}

export async function restoreAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const text = String(fd.get("payload") ?? "");
  const name = String(fd.get("filename") ?? "backup.json").slice(0, 200);
  if (!text) return { message: "Choose a backup file first." };
  if (text.length > 20 * 1024 * 1024) return { message: "That file is larger than 20 MB." };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { message: "That file is not valid JSON." };
  }
  try {
    if (fd.get("apply") !== "1") return { ok: true, data: { preview: previewBackup(db(), data) } };
    const copy = safetyCopy("before-restore");
    restoreBackup(db(), data, name);
    refresh();
    return { ok: true, message: `Restored. Your previous data was saved first to ${copy}.` };
  } catch (e) {
    return failure(e);
  }
}

export async function wipeAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  if (String(fd.get("confirm_text") ?? "") !== "DELETE") return { errors: { confirm_text: 'Type DELETE to confirm.' } };
  let copy = "";
  if (fd.get("keep_copy") === "on") copy = safetyCopy("before-delete");
  wipeData(db());
  // Keep the sign-in name so the app still greets the owner.
  const owner = getOwner(db());
  if (owner) setSetting(db(), "profile", { ownerName: owner.display_name, owners: [owner.display_name] });
  refresh();
  return { ok: true, message: copy ? `All planning data deleted. A safety copy was kept at ${copy}.` : "All planning data deleted." };
}
