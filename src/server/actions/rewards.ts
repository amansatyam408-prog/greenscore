"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, reward, rewardClaim } from "@/db/schema";
import { createCode } from "@/lib/codes";
import { getTier } from "@/lib/scoring";
import { requireRole, requireUser } from "@/lib/session";
import { createRewardSchema } from "@/lib/validation";
import { getScore } from "@/server/queries/scores";
import { describeIssues, fail } from "./form-errors";
import type { FormState } from "./form-state";

const GONE = "This reward is no longer available.";

export async function claimReward(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("rewardId"));
  if (!id.success) return fail(GONE);
  const points = await getScore(user.id);

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    // The lock stops two people from claiming the last one.
    const [row] = await tx.select().from(reward).where(eq(reward.id, id.data)).for("update");
    if (!row || row.isHidden) return GONE;

    const tier = getTier(row.tier);
    if (points < tier.minPoints) return `You need the ${tier.name} tier for this.`;

    const claimed = await tx.$count(rewardClaim, eq(rewardClaim.rewardId, row.id));
    if (row.stock !== null && claimed >= row.stock) return "All of these have been claimed.";

    await tx
      .insert(rewardClaim)
      .values({ rewardId: row.id, userId: user.id, code: createCode() })
      .onConflictDoNothing({ target: [rewardClaim.rewardId, rewardClaim.userId] });
    return null;
  });

  revalidatePath("/", "layout");
  return problem ? fail(problem) : { status: "success" };
}

export async function markClaimUsed(_state: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireRole("moderator");
  const code = String(formData.get("code"));

  const isUsed = await db.transaction(async (tx) => {
    const [claim] = await tx
      .update(rewardClaim)
      .set({ usedAt: new Date() })
      .from(reward)
      .where(
        and(
          eq(rewardClaim.code, code),
          isNull(rewardClaim.usedAt),
          eq(reward.id, rewardClaim.rewardId),
          eq(reward.isSample, false),
        ),
      )
      .returning({ id: rewardClaim.id, title: reward.title });
    if (!claim) return false;

    await tx.insert(auditLog).values({
      actorId: staff.id,
      event: "reward_used",
      subjectId: claim.id,
      details: { title: claim.title },
    });
    return true;
  });

  revalidatePath("/", "layout");
  return isUsed ? { status: "success" } : fail("This code was already used, or is for a sample.");
}

export async function createReward(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole("admin");
  const parsed = createRewardSchema.safeParse({
    ...Object.fromEntries(formData),
    isSample: formData.get("isSample"),
  });
  if (!parsed.success) return describeIssues(parsed.error);

  await db.transaction(async (tx) => {
    const [created] = await tx.insert(reward).values(parsed.data).returning({ id: reward.id });
    await tx.insert(auditLog).values({
      actorId: admin.id,
      event: "reward_added",
      subjectId: created!.id,
      details: { title: parsed.data.title },
    });
  });

  revalidatePath("/", "layout");
  return { status: "success", message: "Reward added." };
}

/** People who already claimed a hidden reward keep their code. */
export async function setRewardHidden(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = z.uuid().safeParse(formData.get("rewardId"));
  if (!id.success) return;
  const isHidden = formData.get("isHidden") === "true";

  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(reward)
      .set({ isHidden })
      .where(and(eq(reward.id, id.data), eq(reward.isHidden, !isHidden)))
      .returning({ id: reward.id, title: reward.title });
    if (!row) return;
    await tx.insert(auditLog).values({
      actorId: admin.id,
      event: isHidden ? "reward_hidden" : "reward_shown",
      subjectId: row.id,
      details: { title: row.title },
    });
  });
  revalidatePath("/", "layout");
}
