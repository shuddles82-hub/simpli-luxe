# Import guide

## What works today

### Seed files

A seed is a JSON file that adds starting goals, tasks, milestones and focus periods. Load it from Settings, Data:

1. Click **Preview**. Nothing changes yet. You see how many records are new and which already exist.
2. Click **Load these records**.

Rules the loader always follows:

- Every record is validated exactly like a form entry. A seed with any invalid record is refused as a whole.
- Duplicates are skipped: goals by year, domain and title; tasks by title and due date; milestones by title; focus periods by period.
- Your existing profile fields are never overwritten. Only empty ones are filled.
- No task arrives completed. Proposed targets arrive as proposed.
- Each load is recorded under Import history with its counts.

`seed/example.json` shows the format with fictional data. `seed/personal.json` holds your own content and is ignored by git.

Format summary:

```json
{
  "format": "divine-alignment-seed",
  "version": 1,
  "kind": "personal",
  "label": "A name for the import history",
  "year": 2027,
  "profile": { "affirmation": "..." },
  "focusPeriods": [{ "period_key": "2027-Q1", "title": "...", "focus": "..." }],
  "goals": [{ "key": "unique-key", "title": "...", "domain_id": "my_life", "parent": "other-key", "dependsOn": ["key"] }],
  "tasks": [{ "title": "...", "goal": "goal-key", "domain_id": "my_life", "due_date": "2026-12-31" }],
  "milestones": [{ "title": "...", "domain_id": "our_life", "kind": "wedding", "date_precision": "month", "date_value": "2027-08", "date_status": "target" }]
}
```

Field names and allowed values match the forms (see `DATA_MODEL.md`).

### Backup restore

Settings, Data, Restore. Choose a backup `.json`, check the preview, then confirm. The current data is saved to `data/backups/` first, and the restore runs in one transaction, so a damaged file changes nothing.

## Coming in Phase 6 (Document Vault)

- Upload and organize Markdown, CSV, JSON, PDF and images into the categories in the brief.
- Every import records its source and date, keeps the original file, marks content as historical or current, previews extracted records, detects duplicates and asks before creating or overwriting anything.
- Historical wedding planning material is imported into the decision register with the status "Historical / Archived", never as confirmed decisions.
- Financial CSV import and export with transfer detection, so internal transfers are never counted as income or spending.
- Creator Pyramid stage definitions imported from existing business documents rather than invented.
