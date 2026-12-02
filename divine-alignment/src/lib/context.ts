import "server-only";
import { db } from "./db";
import { requireUser } from "./auth";
import { getProfile } from "./repo/settings";
import { todayISO, zonedParts } from "./dates";

/** Everything a signed-in page needs: the database, profile, and "today" in the owner's time zone. */
export async function appContext() {
  const user = await requireUser();
  const conn = db();
  const profile = getProfile(conn);
  const now = new Date();
  const today = todayISO(profile.timezone, now);
  const hour = zonedParts(now, profile.timezone).hour;
  return { user, conn, profile, today, hour };
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  return (Array.isArray(v) ? v[0] : v ?? "").toString().slice(0, 200);
}
