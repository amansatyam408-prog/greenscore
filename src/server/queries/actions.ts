import "server-only";
import { and, asc, count, desc, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { ecoAction, pointEntry, user } from "@/db/schema";
import type { ActionType } from "@/lib/action-types";

const PRIVATE_NAME = "Private citizen";

const actionColumns = {
  id: ecoAction.id,
  type: ecoAction.type,
  description: ecoAction.description,
  locationName: ecoAction.locationName,
  occurredOn: ecoAction.occurredOn,
  participants: ecoAction.participants,
  status: ecoAction.status,
  createdAt: ecoAction.createdAt,
  points: pointEntry.points,
  authorName: user.name,
  authorIsPublic: user.isPublic,
};

function selectActions(where?: SQL) {
  return db
    .select(actionColumns)
    .from(ecoAction)
    .innerJoin(user, eq(user.id, ecoAction.userId))
    .leftJoin(pointEntry, eq(pointEntry.actionId, ecoAction.id))
    .where(where)
    .$dynamic();
}

export type ActionRecord = Awaited<ReturnType<typeof selectActions>>[number];

export function getUserActions(userId: string, limit = 100) {
  return selectActions(eq(ecoAction.userId, userId))
    .orderBy(desc(ecoAction.createdAt))
    .limit(limit);
}

/** Approved actions only, with the names of private citizens removed. */
export async function getPublicFeed({
  type,
  limit = 50,
}: { type?: ActionType; limit?: number } = {}) {
  const rows = await selectActions(
    and(eq(ecoAction.status, "approved"), type ? eq(ecoAction.type, type) : undefined),
  )
    .orderBy(desc(ecoAction.occurredOn), desc(ecoAction.createdAt))
    .limit(limit);

  return rows.map((row) => (row.authorIsPublic ? row : { ...row, authorName: PRIVATE_NAME }));
}

/** Oldest first, so nobody waits longer than the people behind them. */
export function getPendingActions(limit = 100) {
  return selectActions(eq(ecoAction.status, "pending"))
    .orderBy(asc(ecoAction.createdAt))
    .limit(limit);
}

export async function getStatusCounts(userId?: string) {
  const rows = await db
    .select({ status: ecoAction.status, total: count() })
    .from(ecoAction)
    .where(userId ? eq(ecoAction.userId, userId) : undefined)
    .groupBy(ecoAction.status);

  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) counts[row.status] = row.total;
  return counts;
}
