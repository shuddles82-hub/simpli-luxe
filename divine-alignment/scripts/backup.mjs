// Saves a consistent copy of the live database into ./backups.
// Usage: npm run backup   (works while the app is running)
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dataDir = process.env.DA_DATA_DIR ? path.resolve(process.env.DA_DATA_DIR) : path.join(process.cwd(), "data");
const src = path.join(dataDir, "divine-alignment.db");
if (!fs.existsSync(src)) {
  console.error(`No database found at ${src}. Open the app once first.`);
  process.exit(1);
}
const outDir = path.join(process.cwd(), "backups");
fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });
const out = path.join(outDir, `divine-alignment-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
const db = new Database(src, { readonly: true });
await db.backup(out);
db.close();
fs.chmodSync(out, 0o600);
console.log(`Backup saved: ${path.relative(process.cwd(), out)}`);
