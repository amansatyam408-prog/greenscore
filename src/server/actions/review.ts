"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import {
  appeal,
  driveParticipant,
  ecoAction,
  evidencePhoto,
  pointEntry,
  reviewDecision,
} from "@/db/schema";
import { hasRequiredPhotos } from "@/lib/evidence";
import {
  APPEAL_WINDOW_DAYS,
  canAppeal,
  DECISION_BLOCK_MESSAGES,
  getDecisionBlock,
} from "@/lib/review";
import { calculatePoints } from "@/lib/scoring";
import { requireRole, requireUser } from "@/lib/session";
import { appealSchema, decisionSchema } from "@/lib/validation";
import { runPhotoChecks } from "@/server/checks/run";
import { describeIssues, fail } from "./form-errors";
import type { FormState } from "./form-state";

/** Locks the action, so two people can't decide on it or change it at the same time. */
async function lockAction(tx: Transaction, actionId: string) {
  const [action] = await tx
    .select()
    .from(ecoAction)
    .where(eq(ecoAction.id, actionId))
    .for("update");
  if (!action) return null;

  const [firstDecision] = await tx
    .select()
    .from(reviewDecision)
    .where(and(eq(reviewDecision.actionId, actionId), eq(reviewDecision.isAppeal, false)));
  return { ...action, firstDecision };
}

/** Records a moderator's decision. Points are added in the same transaction as the approval. */
export async function decideAction(_state: FormState, formData: FormData): Promise<FormState> {
  const reviewer = await requireRole("moderator");
  const parsed = decisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return describeIssues(parsed.error);
  const decision = parsed.data;

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    const action = await lockAction(tx, decision.actionId);
    if (!action) return "This action was withdrawn.";

    const photos = await tx
      .select({ id: evidencePhoto.id, kind: evidencePhoto.kind })
      .from(evidencePhoto)
      .where(eq(evidencePhoto.actionId, action.id));

    const attendees = action.driveId
      ? await tx
          .select({ id: driveParticipant.userId })
          .from(driveParticipant)
          .where(
            and(eq(driveParticipant.driveId, action.driveId), eq(driveParticipant.attended, true)),
          )
      : [];
    const attendeeIds = attendees.map((attendee) => attendee.id);

    const block = getDecisionBlock({
      status: action.status,
      ownerId: action.userId,
      reviewerId: reviewer.id,
      attendeeIds,
      rejectedById: action.firstDecision?.reviewerId ?? null,
      needsPhotos: !hasRequiredPhotos(
        action.type,
        photos.map((photo) => photo.kind),
      ),
    });
    if (block) return DECISION_BLOCK_MESSAGES[block];

    // The citizen can replace photos until a decision is made, so check that these are the
    // ones the moderator saw.
    const current = photos.map((photo) => photo.id).sort();
    if (current.join() !== decision.photoIds.split(",").sort().join()) {
      return "The citizen changed the photos while you were reviewing. Reload the page to see them.";
    }

    await tx.insert(reviewDecision).values({
      actionId: action.id,
      reviewerId: reviewer.id,
      outcome: decision.outcome,
      reason: decision.outcome === "rejected" ? decision.reason : null,
      note: decision.note,
      isAppeal: action.status === "appealed",
    });
    await tx.update(ecoAction).set({ status: decision.outcome }).where(eq(ecoAction.id, action.id));

    if (decision.outcome === "approved") {
      const points = calculatePoints(action).total;
      await tx.insert(pointEntry).values(
        [action.userId, ...attendeeIds].map((userId) => ({
          userId,
          actionId: action.id,
          points,
        })),
      );
    }
    return null;
  });

  if (problem) return fail(problem);

  revalidatePath("/", "layout");
  redirect(`/moderation?decided=${decision.outcome}`);
}

export async function appealAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = appealSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return describeIssues(parsed.error);
  const { actionId, message } = parsed.data;

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    const action = await lockAction(tx, actionId);
    if (!action || action.userId !== user.id) return "This action no longer exists.";

    const hasAppeal = (await tx.$count(appeal, eq(appeal.actionId, actionId))) > 0;
    const decidedAt = action.firstDecision?.createdAt;
    if (!canAppeal({ status: action.status, hasAppeal, decidedAt })) {
      return `A rejected action can be appealed once, within ${APPEAL_WINDOW_DAYS} days.`;
    }

    await tx.insert(appeal).values({ actionId, message });
    await tx.update(ecoAction).set({ status: "appealed" }).where(eq(ecoAction.id, actionId));
    return null;
  });

  if (problem) return fail(problem);

  revalidatePath("/", "layout");
  return { status: "success", message: "Appeal sent." };
}

/** Repeats the automated checks when they failed or haven't finished. */
export async function repeatPhotoChecks(_state: FormState, formData: FormData): Promise<FormState> {
  await requireRole("moderator");
  const actionId = z.uuid().safeParse(formData.get("actionId"));
  if (!actionId.success) return fail("This action no longer exists.");

  if (!(await runPhotoChecks(actionId.data))) {
    return fail("The checks couldn't run. You can try again, or decide without them.");
  }
  revalidatePath("/", "layout");
  return { status: "success", message: "Photos checked." };
}
