import type Database from "better-sqlite3";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { newId, nowStamp, ValidationError } from "./util";

export type User = { id: string; display_name: string; role: "owner" | "partner"; created_at: string };

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const MIN_PASSPHRASE = 12;
export const SESSION_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [scheme, N, r, p, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt") return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = scryptSync(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return timingSafeEqual(expected, actual);
}

export function ownerExists(conn: Database.Database): boolean {
  return !!conn.prepare("SELECT 1 FROM users WHERE role = 'owner' LIMIT 1").get();
}

export function getOwner(conn: Database.Database) {
  return conn.prepare("SELECT id, display_name, role, created_at, password_hash FROM users WHERE role = 'owner' LIMIT 1").get() as
    | (User & { password_hash: string })
    | undefined;
}

export function validatePassphrase(p: string): string | null {
  if (p.length < MIN_PASSPHRASE) return `Use at least ${MIN_PASSPHRASE} characters. A short sentence works well.`;
  if (p.length > 256) return "That passphrase is too long.";
  return null;
}

export function createOwner(conn: Database.Database, displayName: string, passphrase: string): User {
  if (ownerExists(conn)) throw new ValidationError("This app is already set up.");
  const problem = validatePassphrase(passphrase);
  if (problem) throw new ValidationError(problem);
  const name = displayName.trim().slice(0, 60);
  if (!name) throw new ValidationError("Enter your name.");
  const id = newId("user");
  conn
    .prepare("INSERT INTO users (id, display_name, role, password_hash, created_at) VALUES (?, ?, 'owner', ?, ?)")
    .run(id, name, hashPassword(passphrase), nowStamp());
  return { id, display_name: name, role: "owner", created_at: nowStamp() };
}

export function changePassphrase(conn: Database.Database, userId: string, current: string, next: string) {
  const row = conn.prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as { password_hash: string } | undefined;
  if (!row || !verifyPassword(current, row.password_hash)) throw new ValidationError("The current passphrase is not right.");
  const problem = validatePassphrase(next);
  if (problem) throw new ValidationError(problem);
  conn.transaction(() => {
    conn.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(next), userId);
    conn.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  })();
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export function createSession(conn: Database.Database, userId: string): { token: string; expires: Date } {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  conn.prepare("DELETE FROM sessions WHERE expires_at < ?").run(nowStamp());
  conn
    .prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(tokenHash(token), userId, nowStamp(), expires.toISOString());
  return { token, expires };
}

export function userForSession(conn: Database.Database, token: string | undefined): User | null {
  if (!token || token.length > 100) return null;
  const row = conn
    .prepare(
      `SELECT u.id, u.display_name, u.role, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .get(tokenHash(token), nowStamp()) as User | undefined;
  return row ?? null;
}

export function deleteSession(conn: Database.Database, token: string | undefined) {
  if (token) conn.prepare("DELETE FROM sessions WHERE id = ?").run(tokenHash(token));
}
