import "server-only";
import type Database from "better-sqlite3";
import { addDays, monthKey, quarterOf, weekKey } from "./dates";
import { summarize } from "./progress";
import { findOverlaps, workloadNotes } from "./planning";
import { DOMAINS } from "./constants";
import { goalsWithProgress } from "./repo/goals";
import { focusTasks, openTasksForPlanning, recentlyCompleted, taskCounts, upcomingDeadlines } from "./repo/tasks";
import { listMilestones, upcomingMilestones, viewMilestone } from "./repo/milestones";
import { getPeriod } from "./repo/periods";
import type { Profile } from "./repo/settings";

// Gentle prompts, one per day. Never scored, never required.
const PROMPTS = [
  "What is one quiet blessing from yesterday you almost missed?",
  "Who would you like to pray for today?",
  "Where did you notice grace this week?",
  "What are you ready to place in God's hands today?",
  "What small luxury could you enjoy today, simply?",
  "What are you grateful for in your relationship right now?",
  "What would rest look like for you today?",
  "Which plan are you committing to the Lord this week?",
  "What is something you can release, so there is room for joy?",
  "What answered prayer would you like to remember?",
];

export function dashboard(conn: Database.Database, profile: Profile, today: string) {
  const year = Number(today.slice(0, 4));
  const preLaunch = year < profile.editionYear;
  const q = quarterOf(today);
  const quarterPeriod = getPeriod(conn, q.key);
  const monthPeriod = getPeriod(conn, monthKey(today));

  const goals = goalsWithProgress(conn).filter((g) => !g.archived_at);
  const yearGoals = goals.filter((g) => g.year === profile.editionYear);
  const topLevel = yearGoals.filter((g) => !g.parent_id && g.level !== "vision");
  const domains = DOMAINS.map((d) => {
    const items = topLevel.filter((g) => g.domain_id === d.id);
    return { ...d, summary: summarize(items), atRisk: items.filter((g) => g.status === "At Risk" || g.status === "Blocked").length };
  });

  const proposed = goals.filter((g) => g.target_approval === "proposed");
  const attention = goals.filter((g) => g.status === "At Risk" || g.status === "Blocked");

  const msAll = listMilestones(conn).map((m) => viewMilestone(m, today));
  const overlapCandidates = msAll
    .filter((m) => !m.completed_at && ["travel", "wedding", "engagement", "birthday", "anniversary"].includes(m.kind))
    .filter((m) => (m.nextDate ?? m.date_value ?? "") >= today.slice(0, 7))
    .map((m) => ({
      id: m.id,
      title: m.title,
      kind: m.kind,
      date_value: m.recurs_annually ? m.nextDate : m.date_value,
      date_end: m.recurs_annually ? null : m.date_end,
      date_precision: m.date_precision,
    }));
  // Flag only when two or more plans that could move (travel, wedding, engagement) share dates.
  // A birthday inside a trip is context, not a conflict, so it is listed but never triggers a flag alone.
  const MOVABLE = ["travel", "wedding", "engagement"];
  const overlaps = findOverlaps(overlapCandidates).filter((o) => o.items.filter((i) => MOVABLE.includes(i.kind)).length >= 2);

  const undatedTravel = msAll.filter((m) => m.kind === "travel" && !m.date_value && !m.completed_at);
  const counts = taskCounts(conn, today);

  return {
    preLaunch,
    quarter: q,
    quarterPeriod,
    monthPeriod,
    monthKey: monthKey(today),
    week: weekKey(today),
    todayTasks: focusTasks(conn, "today", today),
    weekTasks: focusTasks(conn, "week", today),
    deadlines: upcomingDeadlines(conn, today, 31),
    overdue: counts.overdue ?? 0,
    openTasks: counts.open ?? 0,
    milestones: upcomingMilestones(conn, today, 6),
    domains,
    proposed,
    attention,
    decisionTasks: counts.decisions ?? 0,
    overlaps,
    workload: workloadNotes(openTasksForPlanning(conn), today, profile.weeklyTaskLimit),
    completed: recentlyCompleted(conn, addDays(today, -14)),
    wedding: {
      milestones: msAll.filter((m) => (m.kind === "wedding" || m.kind === "engagement") && !m.archived_at),
      goals: yearGoals.filter((g) => g.domain_id === "our_life" && ["Wedding", "Engagement", "Marriage Preparation"].includes(g.category)),
    },
    travel: { upcoming: upcomingMilestones(conn, today, 50).filter((m) => m.kind === "travel").slice(0, 5), undated: undatedTravel },
    finance: yearGoals.filter((g) => ["Personal Finances", "Shared Finances"].includes(g.category) || (g.category === "Wedding" && g.goal_type === "numeric")),
    business: yearGoals.filter((g) => g.category === "Revenue and Expenses" && g.level === "annual"),
    prompt: PROMPTS[Math.floor(Date.parse(today) / 86_400_000) % PROMPTS.length],
  };
}
