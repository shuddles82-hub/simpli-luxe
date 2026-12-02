# Data model

SQLite, one file. Schema in `src/lib/schema.ts`, versioned with `PRAGMA user_version`. Foreign keys are on. Ids are stable prefixed random strings (`goal_…`, `task_…`, `ms_…`). Timestamps are UTC ISO strings. Calendar dates are `YYYY-MM-DD` strings.

## Phase 1 tables

| Table | Purpose | Key relationships |
|---|---|---|
| `users` | Owner account (partner role reserved for later) | |
| `sessions` | Sign-in sessions. Stores a SHA-256 hash of the cookie token only | `user_id` → users, cascade |
| `settings` | JSON values: `profile`, `dashboard_widgets` | |
| `life_domains` | my_life, our_life, my_legacy | |
| `goals` | Goal hierarchy and measurement | `parent_id` → goals (set null), `domain_id` → life_domains |
| `goal_dependencies` | Goal A depends on goal B | both → goals, cascade. Cycles refused |
| `tasks` | All tasks from any module | `goal_id` → goals (set null), `recurrence_parent_id` → tasks |
| `task_dependencies` | Task waits on task | cascade. Cycles refused |
| `milestones` | Dated life moments with certainty | `linked_goal_id` → goals (set null) |
| `focus_periods` | Quarter themes and monthly focus (`2027-Q1`, `2027-03`) | unique `period_key` |
| `import_records` | Every seed load and restore, with counts | |

## Important fields

**goals:** `year`, `level` (vision, annual, quarterly, monthly, weekly), `period_key`, `goal_type` (numeric, milestone, checklist, habit, reflective), `progress_method` (numeric, tasks, children, milestone, manual, none), `baseline`, `target_value`, `actual_value` (all nullable, NULL means unknown), `unit`, `target_approval` (not_applicable, proposed, approved) with `target_approved_at`, `manual_progress` (0 to 100), `owner`, `commitment` (individual, shared_proposed, shared_agreed), `status` (ten statuses), `status_before_archive`, `visibility` (private, shared), `source`, `completed_at`, `archived_at`.

**Fuzzy dates** (goals `target_date`, milestones `date_value`): stored with a precision of day, month, late_month, quarter, year or unknown. Values are `2027-09-14`, `2027-09`, `2027-Q3` or `2027`. Milestones also carry `date_status`: confirmed, target, proposed, tentative, contingent, to_be_decided, and an optional `date_end` for day ranges.

**tasks:** `status` (todo, in_progress, waiting, needs_decision, done, cancelled shown as "Released"), `recurrence`, `today_focus` (date), `week_priority` (Monday date of the week).

## Calculations

- **Numeric progress** = (actual − baseline) ÷ (target − baseline), clamped 0 to 1. Works for increasing and decreasing goals. Null if baseline, target or actual is missing, or target equals baseline.
- **Task progress** = done ÷ linked tasks, ignoring released and archived tasks. Null with no tasks.
- **Sub-goal progress** = average of measurable sub-goals only.
- **Milestone goals** = 100% when Completed, otherwise "Not yet reached". Excluded from domain averages.
- **Manual** = the entered estimate, always labeled Manual.
- **Reflective** = never measured.
- **Domain summary** = average of measurable top-level goals for the active year, plus counts of awaiting-data, milestone, reflective and completed goals.
- **Countdown** = calendar days from today (in the configured time zone) to the date. Only for confirmed exact dates. Yearly milestones count to the next occurrence; Feb 29 falls back to Feb 28.
- **Overlap flag** = date windows that intersect and include at least two movable plans (travel, wedding, engagement).
- **Workload notes** = more open tasks due this week than the comfortable limit (default 12), or two or more high-priority tasks due the same day.
- **Recurring tasks**: completing one creates the next (daily, weekly, monthly clamped to month end, yearly) exactly once.

## Single source of truth

Each fact is stored once. Task completion updates goal progress by calculation, not by copying a number. Later phases follow the same rule: a wedding payment will be one `payments` row read by the vendor, budget, finance totals and calendar; a paid invoice will be one revenue record.

## Planned entities (later phases)

Permissions and invitations, calendar events, habits and habit logs, reviews, journal and prayer entries, financial accounts, transactions, debts, savings goals, sinking funds, budgets and line items, contributions, vendors, contracts, payments, guests, households, wedding decisions, trips, reservations, business revenue and expenses, brands, campaigns, content items, platform metrics, documents.
