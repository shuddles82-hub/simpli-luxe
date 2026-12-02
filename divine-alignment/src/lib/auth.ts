import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { createSession, deleteSession, userForSession, type User } from "./repo/users";

export const SESSION_COOKIE = "da_session";

// Secure cookies need HTTPS. Browsers treat http://localhost as secure, but not every
// browser does for 127.0.0.1, so this is on whenever the app is served over HTTPS.
const secureCookies = () => process.env.DA_SECURE_COOKIES === "1";

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  return userForSession(db(), store.get(SESSION_COOKIE)?.value);
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

/** Only the owner can change data in this phase. Partner access is a later, invitation-only feature. */
export async function requireOwner(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "owner") redirect("/");
  return u;
}

export async function startSession(userId: string) {
  const { token, expires } = createSession(db(), userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    expires,
  });
}

export async function endSession() {
  const store = await cookies();
  deleteSession(db(), store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
}

// Simple in-memory slow-down for repeated wrong passphrases.
const failures = new Map<string, { count: number; until: number }>();
export function loginBlockedFor(key: string): number {
  const f = failures.get(key);
  if (!f) return 0;
  return Math.max(0, f.until - Date.now());
}
export function recordLoginFailure(key: string) {
  const f = failures.get(key) ?? { count: 0, until: 0 };
  f.count += 1;
  f.until = Date.now() + (f.count >= 5 ? Math.min(15 * 60_000, 2 ** (f.count - 5) * 30_000) : 0);
  failures.set(key, f);
}
export function clearLoginFailures(key: string) {
  failures.delete(key);
}
