// Shared vocabularies. Labels here are user-facing copy: no em dashes.

export const DOMAINS = [
  { id: "my_life", slug: "my-life", name: "My Life", line: "Faith, wellness, finances, career and the joy in between." },
  { id: "our_life", slug: "our-life", name: "Our Life", line: "Love, partnership, home and the traditions we build together." },
  { id: "my_legacy", slug: "my-legacy", name: "My Legacy", line: "The business, the work and the ideas that outlast a season." },
] as const;

export type DomainId = (typeof DOMAINS)[number]["id"];
export const DOMAIN_IDS = DOMAINS.map((d) => d.id) as [DomainId, ...DomainId[]];

export function domainById(id: string) {
  return DOMAINS.find((d) => d.id === id);
}
export function domainBySlug(slug: string) {
  return DOMAINS.find((d) => d.slug === slug);
}

export const CATEGORIES: Record<DomainId, string[]> = {
  my_life: [
    "Faith",
    "Health and Wellness",
    "Personal Finances",
    "Career and Leadership",
    "Personal Development",
    "Milestone Year",
    "Travel and Lifestyle",
    "Little Luxuries",
  ],
  our_life: [
    "Love and Relationship",
    "Engagement",
    "Wedding",
    "Marriage Preparation",
    "Shared Finances",
    "Home and Family",
    "Shared Travel",
    "Traditions",
    "Couples Vision",
  ],
  my_legacy: [
    "Business",
    "App Growth",
    "Email Community",
    "Content",
    "Creator Commerce",
    "Brand Partnerships",
    "Intellectual Property",
    "Revenue and Expenses",
    "Creator Pyramid",
  ],
};

export const GOAL_STATUSES = [
  "Draft",
  "Planned",
  "In Progress",
  "On Track",
  "At Risk",
  "Blocked",
  "On Hold",
  "Completed",
  "Deferred",
  "Archived",
] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_LEVELS = [
  { id: "vision", label: "Long-term vision" },
  { id: "annual", label: "Annual" },
  { id: "quarterly", label: "Quarterly" },
  { id: "monthly", label: "Monthly" },
  { id: "weekly", label: "Weekly" },
] as const;
export type GoalLevel = (typeof GOAL_LEVELS)[number]["id"];

export const GOAL_TYPES = [
  { id: "numeric", label: "Numerical" },
  { id: "milestone", label: "Milestone" },
  { id: "checklist", label: "Checklist" },
  { id: "habit", label: "Recurring habit" },
  { id: "reflective", label: "Reflective (not measured)" },
] as const;
export type GoalType = (typeof GOAL_TYPES)[number]["id"];

export const PROGRESS_METHODS = [
  { id: "numeric", label: "From baseline, target and actual values" },
  { id: "tasks", label: "From completed linked tasks" },
  { id: "children", label: "Average of measurable sub-goals" },
  { id: "milestone", label: "Reached or not yet reached" },
  { id: "manual", label: "Manual estimate (clearly marked)" },
  { id: "none", label: "Not measured (reflective)" },
] as const;
export type ProgressMethod = (typeof PROGRESS_METHODS)[number]["id"];

export const TARGET_APPROVAL = [
  { id: "not_applicable", label: "No numerical target" },
  { id: "proposed", label: "Proposed" },
  { id: "approved", label: "Approved" },
] as const;
export type TargetApproval = (typeof TARGET_APPROVAL)[number]["id"];

export const COMMITMENT = [
  { id: "individual", label: "Individual intention" },
  { id: "shared_proposed", label: "Shared, to confirm together" },
  { id: "shared_agreed", label: "Shared commitment, mutually agreed" },
] as const;
export type Commitment = (typeof COMMITMENT)[number]["id"];

export const PRIORITIES = ["High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const TASK_STATUSES = [
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "waiting", label: "Waiting" },
  { id: "needs_decision", label: "Needs a decision" },
  { id: "done", label: "Done" },
  { id: "cancelled", label: "Released" },
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number]["id"];
export const OPEN_TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "waiting", "needs_decision"];

export const EFFORTS = [
  { id: "", label: "Not estimated" },
  { id: "quick", label: "Quick (under 30 minutes)" },
  { id: "hour", label: "About an hour" },
  { id: "half_day", label: "Half a day" },
  { id: "day", label: "A full day" },
  { id: "multi_day", label: "Several days" },
] as const;

export const RECURRENCE = [
  { id: "none", label: "Does not repeat" },
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
] as const;
export type Recurrence = (typeof RECURRENCE)[number]["id"];

export const MILESTONE_KINDS = [
  { id: "relationship", label: "Relationship" },
  { id: "engagement", label: "Engagement" },
  { id: "wedding", label: "Wedding" },
  { id: "birthday", label: "Birthday" },
  { id: "anniversary", label: "Anniversary" },
  { id: "travel", label: "Travel" },
  { id: "career", label: "Career" },
  { id: "business", label: "Business" },
  { id: "faith", label: "Faith" },
  { id: "personal", label: "Personal" },
] as const;
export type MilestoneKind = (typeof MILESTONE_KINDS)[number]["id"];

export const VISIBILITY = [
  { id: "private", label: "Private (only me)" },
  { id: "shared", label: "Shared (intentionally)" },
] as const;
export type Visibility = (typeof VISIBILITY)[number]["id"];

export function labelOf<T extends { id: string; label: string }>(list: readonly T[], id: string | null | undefined): string {
  return list.find((x) => x.id === id)?.label ?? (id || "");
}
