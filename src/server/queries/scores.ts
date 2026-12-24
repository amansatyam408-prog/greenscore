import "server-only";
import { and, count, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { ecoAction, pointEntry, user } from "@/db/schema";
import { startOfMonthInIndia } from "@/lib/dates";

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

export type LeaderboardPeriod = "month" | "all";

/** The best `limit` people, followed by the viewer if they rank below them. */
export async function getLeaderboard({
  city,
  period,
  viewerId,
  limit = 50,
}: {
  city?: string;
  period: LeaderboardPeriod;
  viewerId: string;
  limit?: number;
}) {
  // Filters the sums instead of the rows, because a tier always comes from all points.
  const isInPeriod =
    period === "month" ? gte(pointEntry.createdAt, startOfMonthInIndia()) : sql`true`;
  const total = sql`sum(${pointEntry.points}) filter (where ${isInPeriod})`;
  const ranked = db
    .select({
      id: user.id,
      name: user.name,
      city: user.city,
      points: sql<number>`${total}`.mapWith(Number).as("points"),
      actions: sql<number>`count(*) filter (where ${isInPeriod})`.mapWith(Number).as("actions"),
      totalPoints: sql<number>`sum(${pointEntry.points})`.mapWith(Number).as("total_points"),
      rank: sql<number>`rank() over (order by ${total} desc)`.mapWith(Number).as("rank"),
      position: sql<number>`row_number() over (order by ${total} desc, ${user.name}, ${user.id})`
        .mapWith(Number)
        .as("position"),
    })
    .from(pointEntry)
    .innerJoin(user, eq(user.id, pointEntry.userId))
    .where(and(eq(user.isPublic, true), city ? eq(user.city, city) : undefined))
    .groupBy(user.id)
    .having(sql`${total} > 0`)
    .as("ranked");

  return db
    .select()
    .from(ranked)
    .where(or(lte(ranked.position, limit), eq(ranked.id, viewerId)))
    .orderBy(ranked.position);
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
