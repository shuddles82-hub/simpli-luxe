// Backup and restore. A backup is one JSON file holding every planning table.
// Login details (users, sessions) are never included, so a backup file cannot be used to sign in.

import type Database from "better-sqlite3";
import { DATA_TABLES, SCHEMA_VERSION, type DataTable } from "../schema";
import { newId, nowStamp, ValidationError } from "./util";

export const BACKUP_FORMAT = "divine-alignment-backup";

export type Backup = {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<DataTable, Record<string, unknown>[]>;
};

export function exportBackup(conn: Database.Database): Backup {
  const tables = {} as Backup["tables"];
  for (const t of DATA_TABLES) tables[t] = conn.prepare(`SELECT * FROM ${t}`).all() as Record<string, unknown>[];
  return { format: BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: nowStamp(), tables };
}

function columns(conn: Database.Database, table: string): Set<string> {
  return new Set((conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
}

export type RestorePreview = { counts: Record<string, number>; exportedAt: string; warnings: string[] };

/** Checks a parsed file without changing anything. Throws a ValidationError explaining any problem. */
export function previewBackup(conn: Database.Database, data: unknown): RestorePreview {
  if (!data || typeof data !== "object") throw new ValidationError("That file is not a Divine Alignment backup.");
  const b = data as Partial<Backup>;
  if (b.format !== BACKUP_FORMAT) throw new ValidationError("That file is not a Divine Alignment backup.");
  if (typeof b.schemaVersion !== "number" || b.schemaVersion > SCHEMA_VERSION)
    throw new ValidationError("That backup was made by a newer version of the app. Update the app first.");
  if (!b.tables || typeof b.tables !== "object") throw new ValidationError("The backup has no data tables.");
  const counts: Record<string, number> = {};
  const warnings: string[] = [];
  for (const t of DATA_TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t];
    if (rows === undefined) {
      warnings.push(`No ${t.replace(/_/g, " ")} in this file. That table will be empty after restoring.`);
      counts[t] = 0;
      continue;
    }
    if (!Array.isArray(rows)) throw new ValidationError(`The ${t} section is damaged.`);
    const cols = columns(conn, t);
    for (const r of rows) {
      if (!r || typeof r !== "object" || Array.isArray(r)) throw new ValidationError(`A row in ${t} is damaged.`);
      for (const k of Object.keys(r)) if (!cols.has(k)) throw new ValidationError(`Unknown field "${k}" in ${t}.`);
    }
    counts[t] = rows.length;
  }
  return { counts, exportedAt: String(b.exportedAt ?? "unknown"), warnings };
}

/**
 * Replaces all planning data with the backup's contents in one transaction.
 * If anything fails (including a broken link between records) nothing changes.
 */
export function restoreBackup(conn: Database.Database, data: unknown, sourceName: string): RestorePreview {
  const preview = previewBackup(conn, data);
  const b = data as Backup;
  conn.transaction(() => {
    conn.pragma("defer_foreign_keys = ON");
    for (const t of [...DATA_TABLES].reverse()) conn.prepare(`DELETE FROM ${t}`).run();
    for (const t of DATA_TABLES) {
      const rows = (b.tables[t] ?? []) as Record<string, unknown>[];
      const cols = columns(conn, t);
      for (const r of rows) {
        const keys = Object.keys(r).filter((k) => cols.has(k));
        const values = keys.map((k) => {
          const v = r[k];
          if (v === null || typeof v === "string" || typeof v === "number") return v;
          if (typeof v === "boolean") return v ? 1 : 0;
          throw new ValidationError(`Unsupported value in ${t}.${k}`);
        });
        conn.prepare(`INSERT INTO ${t} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).run(...values);
      }
    }
    conn
      .prepare("INSERT INTO import_records (id, source_name, source_kind, imported_at, record_counts, notes) VALUES (?, ?, 'backup_restore', ?, ?, ?)")
      .run(newId("imp"), sourceName.slice(0, 200), nowStamp(), JSON.stringify(preview.counts), `Backup exported ${preview.exportedAt}`);
  })();
  return preview;
}

/** Removes every planning record. Login and the domain list stay. */
export function wipeData(conn: Database.Database) {
  conn.transaction(() => {
    conn.pragma("defer_foreign_keys = ON");
    for (const t of [...DATA_TABLES].reverse()) conn.prepare(`DELETE FROM ${t}`).run();
  })();
}
