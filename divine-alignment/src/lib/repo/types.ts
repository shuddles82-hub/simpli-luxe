import type {
  Commitment,
  DomainId,
  GoalLevel,
  GoalStatus,
  GoalType,
  MilestoneKind,
  Priority,
  ProgressMethod,
  Recurrence,
  TargetApproval,
  TaskStatus,
  Visibility,
} from "../constants";
import type { DatePrecision, DateStatus } from "../dates";
import type { ProgressResult } from "../progress";

export type Goal = {
  id: string;
  year: number;
  level: GoalLevel;
  period_key: string | null;
  title: string;
  description: string;
  domain_id: DomainId;
  category: string;
  parent_id: string | null;
  target_date: string | null;
  target_precision: DatePrecision;
  goal_type: GoalType;
  progress_method: ProgressMethod;
  baseline: number | null;
  target_value: number | null;
  actual_value: number | null;
  unit: string | null;
  target_approval: TargetApproval;
  target_approved_at: string | null;
  manual_progress: number | null;
  priority: Priority;
  owner: string;
  commitment: Commitment;
  status: GoalStatus;
  status_before_archive: string | null;
  visibility: Visibility;
  notes: string;
  sort_order: number;
  source: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
};

export type GoalWithProgress = Goal & { progress: ProgressResult; childCount: number; taskCount: number };

export type Task = {
  id: string;
  title: string;
  goal_id: string | null;
  domain_id: DomainId;
  category: string;
  due_date: string | null;
  priority: Priority;
  owner: string;
  status: TaskStatus;
  effort: string;
  notes: string;
  recurrence: Recurrence;
  recurrence_parent_id: string | null;
  week_priority: string | null;
  today_focus: string | null;
  visibility: Visibility;
  sort_order: number;
  source: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
};

export type TaskWithGoal = Task & { goal_title: string | null; blocked_by: number };

export type Milestone = {
  id: string;
  title: string;
  description: string;
  domain_id: DomainId;
  kind: MilestoneKind;
  date_value: string | null;
  date_end: string | null;
  date_precision: DatePrecision;
  date_status: DateStatus;
  recurs_annually: 0 | 1;
  linked_goal_id: string | null;
  visibility: Visibility;
  notes: string;
  source: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
};

export type FocusPeriod = {
  id: string;
  period_key: string;
  kind: "quarter" | "month";
  title: string;
  focus: string;
  source: string;
  created_at: string;
  updated_at: string;
};

export type ImportRecord = {
  id: string;
  source_name: string;
  source_kind: string;
  imported_at: string;
  record_counts: string;
  notes: string;
};
