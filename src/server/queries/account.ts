import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { account } from "@/db/schema";

/** The ways this person can sign in: "credential" is a password. */
export async function getSignInMethods(userId: string): Promise<string[]> {
  const rows = await db
    .select({ providerId: account.providerId })
    .from(account)
    .where(eq(account.userId, userId));
  return rows.map((row) => row.providerId);
}
