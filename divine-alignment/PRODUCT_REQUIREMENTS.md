# Product requirements

A condensed, privacy-safe summary of the owner's master build brief. The full brief, with personal details, stays with the owner and is not stored in this public repository. Owner-specific content (goals, dates, milestones, affirmation) lives only in the git-ignored `seed/personal.json`.

## Purpose

A private, persistent, editable personal operating system for the 2027 edition and future years. It combines an action board, goal management, an executive Command Center, financial planning, wedding planning, habits, travel, business management and reflection. Every major feature must be functional with real persistence, not decorative.

## Principles

- Support life, do not create another obligation. No guilt, streak pressure or urgency mechanics.
- Faith is present naturally and is never scored. Relationship health is never scored, and no partner is ever rated.
- Never invent personal information, balances, metrics, decisions or exact dates. Show real empty states.
- Distinguish proposed from approved targets, individual intentions from shared commitments, and historical from current information.
- Private by default. Shared only when intentionally marked, and only with invitation-based, scoped access.

## Structure

Three domains: **My Life** (faith, wellness, personal finances, career, personal development, milestone year, travel, little luxuries), **Our Life** (relationship, engagement, wedding, marriage preparation, shared finances, home and family, shared travel, traditions, couples vision) and **My Legacy** (business, app growth, email community, content, creator commerce, partnerships, intellectual property, revenue, creator pyramid).

Global modules: Command Center, Visual Action Board, Goal Manager, Master Task Manager, Master Calendar, Habit Tracker, Financial Command Center, Monthly Reviews, Gratitude and Prayer Journal, Document Vault, Settings, Archive.

## Key requirements by module

- **Command Center:** date, greeting, theme and affirmation, current quarter and month focus, today's three actions, deadlines, milestones with countdowns for confirmed exact dates only, goal progress by domain, weekly priorities, financial, business, wedding, habit and travel summaries, a reflection prompt, quick add, decisions waiting, recent completions. Widgets can be shown, hidden and reordered.
- **Goals:** annual, quarterly, monthly and weekly hierarchy with all fields in the brief (baseline, target, actual, unit, owner, dependencies, method, ten statuses, created, updated and completed dates). Numerical, milestone, checklist and recurring habit goals. Progress from real data. Manual progress clearly labeled. Missing baseline never shown as zero.
- **Tasks:** created from anywhere, linked to goals, with owner, recurrence, dependencies and effort. Today, This Week, Upcoming, Overdue, Kanban and Completed views. Weekly top three. Filter by owner. Flag heavy weeks and same-day conflicts instead of demanding everything at once.
- **Relationship and Wedding HQ:** milestones, decision register with historical, proposed, mutually agreed, booked, completed and declined statuses, budget with automatic totals, guests, vendors, timeline generated from the confirmed date or a labeled planning window. Historical planning material imports as reference only. Nothing is booked or committed automatically.
- **Financial Command Center:** personal, shared, wedding, travel and business views, debt snowball and avalanche comparison, savings calculators, sinking funds, recurring and imported transactions, no double counting, no credentials or full account numbers, no bank connections without approval.
- **Business:** owned platforms, creator commerce, partnership CRM with separate production and usage fees, content calendar for the existing series, intellectual property and Creator Pyramid tracking with stage definitions imported, not invented.
- **Calendar, habits, reviews, vault:** calendar views across modules in America/Detroit with export; habits that can pause; monthly reviews with optional 1 to 5 scores where appropriate; document vault with import previews, duplicate detection and approval.
- **Privacy:** authentication, access control, input validation, safe uploads, export, deletion, backup and restore, session security.

## Acceptance criteria

The eighteen acceptance criteria from the brief are tracked one by one in `IMPLEMENTATION_ROADMAP.md`.
