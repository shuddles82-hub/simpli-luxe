import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { exportBackup } from "@/lib/repo/backup";
import { getProfile } from "@/lib/repo/settings";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== "owner") return new NextResponse("Not signed in", { status: 401 });
  const conn = db();
  const body = JSON.stringify(exportBackup(conn), null, 2);
  const day = todayISO(getProfile(conn).timezone);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="divine-alignment-backup-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
