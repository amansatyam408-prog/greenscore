import "server-only";
import { and, asc, count, desc, eq, or, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { reward, rewardClaim } from "@/db/schema";

const claimedCount = sql<number>`(${db
  .select({ total: count() })
  .from(rewardClaim)
  .where(eq(rewardClaim.rewardId, reward.id))})`.mapWith(Number);

/** Visible rewards, and hidden ones this person claimed before they were hidden. */
export async function getRewards(userId: string) {
  const rows = await db
    .select({
      id: reward.id,
      title: reward.title,
      description: reward.description,
      partner: reward.partner,
      tier: reward.tier,
      stock: reward.stock,
      isSample: reward.isSample,
      claimed: claimedCount,
      code: rewardClaim.code,
      usedAt: rewardClaim.usedAt,
    })
    .from(reward)
    .leftJoin(rewardClaim, and(eq(rewardClaim.rewardId, reward.id), eq(rewardClaim.userId, userId)))
    .where(or(eq(reward.isHidden, false), isNotNull(rewardClaim.id)))
    .orderBy(asc(reward.tier), asc(reward.createdAt), asc(reward.title));

  return rows.map(({ code, usedAt, stock, claimed, ...row }) => ({
    ...row,
    remaining: stock === null ? null : Math.max(0, stock - claimed),
    claim: code === null ? null : { code, usedAt },
  }));
}

export type RewardRecord = Awaited<ReturnType<typeof getRewards>>[number];

export function getAllRewards() {
  return db
    .select({
      id: reward.id,
      title: reward.title,
      partner: reward.partner,
      tier: reward.tier,
      stock: reward.stock,
      isSample: reward.isSample,
      isHidden: reward.isHidden,
      claimed: claimedCount,
    })
    .from(reward)
    .orderBy(asc(reward.isHidden), desc(reward.createdAt), asc(reward.title));
}
