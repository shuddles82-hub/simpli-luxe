// Database schema and migrations. Kept free of Next.js imports so tests and
// scripts can open the same database directly.

import Database from "better-sqlite3";
import fs from "node:fs";

export const SCHEMA_VERSION = 1;

const MIGRATIONS: Record<number, string> = {
  1: `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner','partner')),
    password_hash TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,               -- sha256 of the cookie token, never the token itself
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL                -- JSON
  );

  CREATE TABLE life_domains (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort INTEGER NOT NULL
  );

  CREATE TABLE goals (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL,
    level TEXT NOT NULL CHECK (level IN ('vision','annual','quarterly','monthly','weekly')),
    period_key TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    domain_id TEXT NOT NULL REFERENCES life_domains(id),
    category TEXT NOT NULL DEFAULT '',
    parent_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
    target_date TEXT,
    target_precision TEXT NOT NULL DEFAULT 'unknown'
      CHECK (target_precision IN ('day','month','late_month','quarter','year','unknown')),
    goal_type TEXT NOT NULL CHECK (goal_type IN ('numeric','milestone','checklist','habit','reflective')),
    progress_method TEXT NOT NULL CHECK (progress_method IN ('numeric','tasks','children','milestone','manual','none')),
    baseline REAL,
    target_value REAL,
    actual_value REAL,
    unit TEXT,
    target_approval TEXT NOT NULL DEFAULT 'not_applicable'
      CHECK (target_approval IN ('not_applicable','proposed','approved')),
    target_approved_at TEXT,
    manual_progress REAL CHECK (manual_progress IS NULL OR (manual_progress >= 0 AND manual_progress <= 100)),
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High','Medium','Low')),
    owner TEXT NOT NULL,
    commitment TEXT NOT NULL DEFAULT 'individual' CHECK (commitment IN ('individual','shared_proposed','shared_agreed')),
    status TEXT NOT NULL DEFAULT 'Planned' CHECK (status IN
      ('Draft','Planned','In Progress','On Track','At Risk','Blocked','On Hold','Completed','Deferred','Archived')),
    status_before_archive TEXT,
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','shared')),
    notes TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT,
    archived_at TEXT
  );
  CREATE INDEX goals_domain ON goals(domain_id, year);
  CREATE INDEX goals_parent ON goals(parent_id);

  CREATE TABLE goal_dependencies (
    goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    depends_on_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    PRIMARY KEY (goal_id, depends_on_id),
    CHECK (goal_id <> depends_on_id)
  );

  CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
    domain_id TEXT NOT NULL REFERENCES life_domains(id),
    category TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High','Medium','Low')),
    owner TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','waiting','needs_decision','done','cancelled')),
    effort TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none','daily','weekly','monthly','yearly')),
    recurrence_parent_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    week_priority TEXT,                -- Monday date of the week it is a top-three priority for
    today_focus TEXT,                  -- date it is one of the day's three most important actions
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','shared')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT,
    archived_at TEXT
  );
  CREATE INDEX tasks_goal ON tasks(goal_id);
  CREATE INDEX tasks_due ON tasks(due_date);

  CREATE TABLE task_dependencies (
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, depends_on_id),
    CHECK (task_id <> depends_on_id)
  );

  CREATE TABLE milestones (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    domain_id TEXT NOT NULL REFERENCES life_domains(id),
    kind TEXT NOT NULL,
    date_value TEXT,
    date_end TEXT,
    date_precision TEXT NOT NULL DEFAULT 'unknown'
      CHECK (date_precision IN ('day','month','late_month','quarter','year','unknown')),
    date_status TEXT NOT NULL DEFAULT 'to_be_decided'
      CHECK (date_status IN ('confirmed','target','proposed','tentative','contingent','to_be_decided')),
    recurs_annually INTEGER NOT NULL DEFAULT 0 CHECK (recurs_annually IN (0,1)),
    linked_goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','shared')),
    notes TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT,
    archived_at TEXT
  );

  CREATE TABLE focus_periods (
    id TEXT PRIMARY KEY,
    period_key TEXT NOT NULL UNIQUE,   -- 2027-Q1, 2027-03, 2026-12
    kind TEXT NOT NULL CHECK (kind IN ('quarter','month')),
    title TEXT NOT NULL DEFAULT '',
    focus TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE import_records (
    id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    source_kind TEXT NOT NULL,
    imported_at TEXT NOT NULL,
    record_counts TEXT NOT NULL,       -- JSON
    notes TEXT NOT NULL DEFAULT ''
  );

  INSERT INTO life_domains (id, name, sort) VALUES
    ('my_life', 'My Life', 1),
    ('our_life', 'Our Life', 2),
    ('my_legacy', 'My Legacy', 3);
  `,
};

export function migrate(conn: Database.Database): void {
  const current = conn.pragma("user_version", { simple: true }) as number;
  for (let v = current + 1; v <= SCHEMA_VERSION; v++) {
    conn.transaction(() => {
      conn.exec(MIGRATIONS[v]);
      conn.pragma(`user_version = ${v}`);
    })();
  }
}

export function openDatabase(file: string): Database.Database {
  const isNew = file !== ":memory:" && !fs.existsSync(file);
  const conn = new Database(file);
  if (isNew) {
    try {
      fs.chmodSync(file, 0o600);
    } catch {
      /* best effort on filesystems without POSIX modes */
    }
  }
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  conn.pragma("busy_timeout = 5000");
  migrate(conn);
  return conn;
}

/** Tables that hold the owner's planning data. Backups and restores cover exactly these. */
export const DATA_TABLES = [
  "settings",
  "goals",
  "goal_dependencies",
  "tasks",
  "task_dependencies",
  "milestones",
  "focus_periods",
  "import_records",
] as const;
export type DataTable = (typeof DATA_TABLES)[number];
