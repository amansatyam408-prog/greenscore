import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { ecoAction, pointEntry, user } from "@/db/schema";

export async function getScore(userId: string): Promise<number> {
  const [row] = await db
    .select({ points: sql<number>`coalesce(sum(${pointEntry.points}), 0)`.mapWith(Number) })
    .from(pointEntry)
    .where(eq(pointEntry.userId, userId));

  return row?.points ?? 0;
}

export async function getPointsByType(userId: string) {
  return db
    .select({
      type: ecoAction.type,
      points: sql<number>`sum(${pointEntry.points})`.mapWith(Number),
      actions: count(),
    })
    .from(pointEntry)
    .innerJoin(ecoAction, eq(ecoAction.id, pointEntry.actionId))
    .where(eq(pointEntry.userId, userId))
    .groupBy(ecoAction.type)
    .orderBy(desc(sql`sum(${pointEntry.points})`));
}

export async function getLeaderboard(city?: string, limit = 50) {
  const points = sql<number>`sum(${pointEntry.points})`.mapWith(Number);

  return db
    .select({
      id: user.id,
      name: user.name,
      city: user.city,
      points,
      actions: count(),
      rank: sql<number>`rank() over (order by sum(${pointEntry.points}) desc)`.mapWith(Number),
    })
    .from(pointEntry)
    .innerJoin(user, eq(user.id, pointEntry.userId))
    .where(and(eq(user.isPublic, true), city ? eq(user.city, city) : undefined))
    .groupBy(user.id)
    .orderBy(desc(points), user.name)
    .limit(limit);
}

export async function getLeaderboardCities(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ city: user.city })
    .from(pointEntry)
    .innerJoin(user, eq(user.id, pointEntry.userId))
    .where(and(eq(user.isPublic, true), sql`${user.city} <> ''`))
    .orderBy(user.city);

  return rows.map((row) => row.city);
}
