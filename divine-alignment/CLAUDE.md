# CLAUDE.md: Divine Alignment

Divine Alignment is the owner's private personal operating system. It lives in `divine-alignment/` inside the public `simpli-luxe` repository, but it is a separate app: separate `package.json`, never deployed, run locally at http://localhost:3100.

The parent repo's CLAUDE.md rules still apply here where relevant, especially: no em dashes anywhere, warm and calm tone, no urgency or streak-shaming, ask before deleting files.

## Non-negotiables

1. **The repository is public. Never commit personal data.** Real names of other people, dates, finances, relationship details, career details and the seed file stay out of git. `data/`, `backups/` and `seed/personal.json` are ignored. Do not put personal examples in docs, tests or code comments. Tests that need personal data read `seed/personal.json` only if it exists.
2. **Never invent dates, balances, metrics or decisions.** Engagement and wedding milestones are target months until the owner enters an exact confirmed date. Countdowns run only when `date_precision = 'day'` and `date_status = 'confirmed'` (`canCountdown` in `src/lib/dates.ts`).
3. **Unknown is never zero.** A blank number is stored as NULL. `numericProgress` returns null without a baseline, target and actual. Reflective goals (faith, relationship) use `progress_method = 'none'` and are never scored. Milestone goals are kept out of averages.
4. **Proposed vs approved targets.** `target_approval` is `proposed` until the owner clicks Approve. Changing an approved target sends it back to `proposed`.
5. **Nothing completes itself.** Seeds force tasks to `todo`. Only an explicit user action sets `done`.
6. **Never assign to another person automatically.** Seeds use the owner. The owner list is just labels; it grants no access.
7. **Imports never overwrite.** Seeds skip duplicates and only fill empty profile fields. Restores save a safety copy first and run in one transaction.
8. **Today is computed in the configured time zone** (default America/Detroit) with `todayISO`. All calendar math uses plain `YYYY-MM-DD` strings. Timestamps are stored in UTC and shown with `formatStamp`.

## Architecture

- Next.js 15 App Router, React 19, TypeScript (strict), plain CSS with tokens in `src/app/globals.css`. No Tailwind, no component library (matches the Simpli Luxe house style).
- SQLite via `better-sqlite3`, one file at `data/divine-alignment.db` (or `DA_DATA_DIR`). Schema and migrations in `src/lib/schema.ts` (`PRAGMA user_version`). Add a new numbered migration; never edit a shipped one.
- Data access in `src/lib/repo/*.ts`. Every function takes the connection as its first argument so tests can use a temp database. These files must not import Next.js.
- Validation with zod in `src/lib/validation.ts`, shared by forms and seed loading.
- All writes go through server actions in `src/app/actions.ts`. Each starts with `requireOwner()`. Ids are checked against a pattern, redirect targets through `safeBack`.
- Pages under `src/app/(app)` call `appContext()`, which enforces sign-in.
- Pure logic: `dates.ts`, `progress.ts`, `planning.ts`. Keep it pure and tested.

## Working here

- `npm test` (vitest) must pass. Add tests for any calculation, date rule or data rule you touch.
- `npm run typecheck` and `npm run build` must pass.
- For UI changes, run the app against a throwaway `DA_DATA_DIR` and check 375px width.
- Update `IMPLEMENTATION_ROADMAP.md` (status checklist) and `CHANGELOG.md` with each change.
- Approval needed from the owner before: hosting or deploying, any paid service, connecting banks, calendars or other external services, enabling partner access, or any irreversible data migration.
