# Testing

## Automated tests

```
npm test
```

46 tests in `tests/`:

- `dates.test.ts`: today in America/Detroit (including the evening hours when UTC is already tomorrow, and daylight saving time), calendar day counts, countdown eligibility, fuzzy date formatting and windows, Monday weeks, month-end math, yearly occurrences including Feb 29, timestamps shown in the owner's time zone.
- `progress.test.ts`: numeric progress never treats a blank baseline as zero, decreasing goals, clamping, task progress ignores released and archived tasks, reflective goals never scored, manual progress labeled, sub-goal averages, milestone goals kept out of averages, recurrence, workload notes, overlap detection.
- `repo.test.ts`: against a real temporary SQLite file. Goal create, edit, complete, archive, restore; proposed vs approved targets (and re-proposing a changed target); parent and dependency cycles refused; task completion updates goal progress; recurring tasks spawn once; today's three capped; overdue by date; milestone countdown rules; persistence after reopening the database; backup round trip with no sign-in data; damaged or foreign backups refused with nothing changed; example seed loads and a second load finds duplicates; the personal seed (if present) validates, keeps targets proposed and never confirms engagement or wedding dates; passphrase hashing and sessions.

Also run `npm run typecheck` and `npm run build`.

## Browser walkthrough (done for Phase 1)

Run against a throwaway database with `DA_DATA_DIR=/tmp/some-folder npm start`, using Playwright with Chromium:

- Unauthenticated visits redirect to setup or sign-in; the backup download returns 401.
- Setup validation keeps entered values. Personal seed preview, load, and duplicate detection on a second preview.
- Command Center shows the pre-launch label, affirmation, target windows (not dates) for month-level milestones, an overlap flag when two movable plans share dates (and no flag for a birthday inside a trip), and proposed targets awaiting review.
- Milestones: anniversary and birthday ordinals derived from the original date; a countdown on confirmed exact dates only, never on target or proposed dates.
- Completing a linked task moves goal progress from 0 of 1 to 1 of 1 (100%).
- Approving a proposed target; "Baseline not recorded yet" shown instead of 0%.
- Goal form validation; create, archive, find in Archive, restore.
- Today's three refuses a fourth.
- Backup download, server restart, sign-in with wrong then right passphrase, data still present, delete everything, restore from the downloaded file, data back.
- 375px width: no horizontal scroll on Command Center, Goals, Tasks, Settings, Data and the goal form; the More menu navigates.
- No browser console errors.

## Not yet tested

- Screen reader pass (structure uses labels, landmarks and aria attributes, but no assistive technology run yet).
- Safari and Firefox (Chromium only so far).
- Very large data sets.
- Permission tests (no second user exists until Phase 6).
