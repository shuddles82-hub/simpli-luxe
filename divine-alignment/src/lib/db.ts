import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { openDatabase } from "./schema";

// One SQLite file holds everything. It lives in ./data (ignored by git) unless
// DA_DATA_DIR points somewhere else, for example a synced, encrypted folder.

export function dataDir(): string {
  return process.env.DA_DATA_DIR ? path.resolve(process.env.DA_DATA_DIR) : path.join(process.cwd(), "data");
}

export function dbPath(): string {
  return path.join(dataDir(), "divine-alignment.db");
}

const g = globalThis as unknown as { __daDb?: Database.Database };

export function db(): Database.Database {
  if (!g.__daDb) {
    fs.mkdirSync(dataDir(), { recursive: true, mode: 0o700 });
    g.__daDb = openDatabase(dbPath());
  }
  return g.__daDb;
}
