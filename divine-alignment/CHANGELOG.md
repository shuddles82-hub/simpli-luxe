# Changelog

## 0.1.0, December 2026: Phase 1 Foundation

- New local-first app in `divine-alignment/`, separate from the Simpli Luxe site and never deployed.
- SQLite database with versioned migrations; owner-only file permissions.
- Passphrase sign-in with hashed sessions and slow-down on repeated failures.
- Command Center: greeting, edition, affirmation, scripture, principles, current focus, today's three, weekly priorities, deadlines, milestones with honest countdowns, goal progress by domain, decisions waiting (proposed targets, at-risk goals, date overlaps), wedding, travel, financial and business goal summaries, habit placeholder, reflection prompt, recent completions. Widgets can be hidden and reordered.
- Goal Manager with hierarchy, dependencies, proposed and approved targets, numeric, task, sub-goal, milestone, manual and reflective progress.
- Task Manager with Today, This Week, Upcoming, Overdue, Board, Completed and All views, owner and domain filters, today's three, weekly three, recurrence, dependencies and gentle workload notes.
- Milestones with date precision and certainty, yearly repeats, and overlap detection.
- My Life, Our Life and My Legacy pages; module roadmap page; Archive.
- Settings: identity, active year, time zone, owners, comfortable weekly task limit, focus periods, passphrase.
- Seed loading with preview and duplicate detection; backup download; restore with preview and automatic safety copy; delete all; `npm run backup`.
- 46 automated tests and a browser walkthrough.
