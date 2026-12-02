# Implementation roadmap

Status key: **Implemented and tested**, **Implemented**, **Planned**, **Blocked** (needs an owner decision).

## Architecture decisions (reversible defaults)

| Decision | Choice | Why |
|---|---|---|
| Location | `divine-alignment/` inside the simpli-luxe repo, separate package | Only repository available to this session. Never deployed. Recommend moving to its own private repository |
| Framework | Next.js 15 App Router, React 19, TypeScript strict | Same family as the Simpli Luxe app; full-stack in one process |
| Styling | Plain CSS with tokens | Matches the house rule (no Tailwind, no component library) |
| Database | SQLite via better-sqlite3, one local file | Reliable, portable, zero services, easy to back up. Data layer is isolated so a move to Postgres later is contained |
| Validation | zod | Shared by forms and imports |
| Tests | Vitest | Fast, no browser needed for logic and data tests |
| Auth | Local passphrase with hashed sessions | Protects the app in the browser without any external service |

## Phase 1: Foundation

| Item | Status |
|---|---|
| Project architecture, design system, navigation (desktop and mobile) | Implemented and tested |
| Database, migrations, data model for Phase 1 entities | Implemented and tested |
| Sign-in, sessions, passphrase change | Implemented and tested |
| Command Center with configurable, reorderable widgets | Implemented and tested |
| Goal Manager: hierarchy, all fields, ten statuses, four goal types plus reflective, dependencies, proposed vs approved targets | Implemented and tested |
| Task Manager: views, Kanban, filters by owner and domain, today's three, weekly three, recurrence, dependencies, workload notes | Implemented and tested |
| Milestones with precision, certainty, yearly repeats, countdowns for confirmed dates only, overlap flags | Implemented and tested |
| Life domain pages | Implemented |
| Focus periods (quarter themes and monthly focus) | Implemented |
| Archive and restore | Implemented and tested |
| Seed loading with preview and duplicate detection | Implemented and tested |
| Backup download, restore with preview, delete all, command-line backup | Implemented and tested |

## Later phases

| Phase | Scope | Status |
|---|---|---|
| 2 | Relationship dashboard, Wedding HQ (overview, budget, guests, vendors, timeline, decision register, marriage preparation), wedding calendar | Planned |
| 3 | Financial Command Center, debts with snowball and avalanche, savings and sinking funds, business finances, charts | Planned |
| 4 | Simpli Luxe dashboard, revenue, partnership CRM, content calendar, creator commerce, metrics, intellectual property, Creator Pyramid | Planned |
| 5 | Faith, wellness, career, personal development, trips, Chapter milestone, Little Luxuries | Planned |
| 6 | Visual Action Board, habit tracker, monthly reviews, Document Vault, CSV import and export, calendar export, shared access | Planned |
| 7 | Full QA: accessibility audit, permission tests, security review, visual refinement | Planned |

## Needs the owner's decision

| Decision | Status |
|---|---|
| Move to a separate private GitHub repository | Recommended, awaiting approval |
| Hosting (for phone access away from home) and which services | Blocked until approved. See `PRIVACY_SECURITY.md` |
| Partner access, and what is shared | Blocked until approved |
| Calendar integration (Google Calendar) | Blocked until approved. Export files come first |
| Any bank, brokerage or payment connection | Not planned without explicit approval |

## Acceptance criteria (from the brief)

| # | Criterion | Status |
|---|---|---|
| 1 | Goals can be created, edited, archived and completed | Tested (unit and browser) |
| 2 | Tasks linked to goals update progress | Tested (unit and browser) |
| 3 | Records persist across refreshes and restarts | Tested (reopen database; restart server) |
| 4 | Wedding expenses and payment schedules calculate correctly | Planned, Phase 2 |
| 5 | Financial data not double-counted | Planned, Phase 3 (single-record design in place) |
| 6 | Unconfirmed dates never shown as confirmed | Tested |
| 7 | Countdowns use the correct date and time zone | Tested, including DST and the UTC evening edge |
| 8 | Historical wedding decisions distinguishable | Planned, Phase 2 |
| 9 | Revenue charts reflect actual data | Partly: revenue goals show only recorded values. Charts in Phase 4 |
| 10 | Proposed targets reviewed, approved, edited | Tested |
| 11 | Mobile navigation practical | Tested at 375px, no horizontal scroll on main pages |
| 12 | Sensitive data private by default | Implemented (private default, sign-in on every page) |
| 13 | Private records hidden from a shared user | Planned with shared access, Phase 6 |
| 14 | Backup and restore work | Tested (unit and browser) |
| 15 | Imported data can be previewed and approved | Tested for seeds and restores |
| 16 | Empty states do not show fabricated progress | Tested |
| 17 | Future-year planning supported | Implemented (year on goals, active year setting) |
| 18 | Consistent design system | Implemented; refinement continues in Phase 7 |
