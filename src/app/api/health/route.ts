import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isPhotoStorageReady } from "@/server/evidence/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    if (!(await isPhotoStorageReady())) throw new Error("Photo storage is not reachable");
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("Health check failed", error);
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
