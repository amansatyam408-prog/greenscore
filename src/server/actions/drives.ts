"use server";

import { and, count, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import { auditLog, drive, driveParticipant, ecoAction } from "@/db/schema";
import { getDrivePhase, getJoinBlock, MAX_OPEN_DRIVES } from "@/lib/drives";
import { hasRole, type Role } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { cancelDriveSchema, createDriveSchema } from "@/lib/validation";
import { describeIssues, fail } from "./form-errors";
import type { FormState } from "./form-state";

const GONE = "This drive no longer exists.";

/** Locks the drive, so the last place can't go to two people. */
async function lockDrive(tx: Transaction, driveId: string) {
  const [row] = await tx.select().from(drive).where(eq(drive.id, driveId)).for("update");
  if (!row) return null;

  const [joined, logged] = await Promise.all([
    tx.$count(driveParticipant, eq(driveParticipant.driveId, driveId)),
    tx.$count(ecoAction, eq(ecoAction.driveId, driveId)),
  ]);
  return { ...row, phase: getDrivePhase(row), joined, isLogged: logged > 0 };
}

export async function createDrive(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = createDriveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return describeIssues(parsed.error);

  const [open] = await db
    .select({ total: count() })
    .from(drive)
    .where(
      and(eq(drive.organiserId, user.id), isNull(drive.cancelledAt), gt(drive.endsAt, new Date())),
    );
  if ((open?.total ?? 0) >= MAX_OPEN_DRIVES) {
    return fail(`You can plan ${MAX_OPEN_DRIVES} drives at a time. Finish or cancel one first.`);
  }

  const [created] = await db
    .insert(drive)
    .values({ ...parsed.data, organiserId: user.id })
    .returning({ id: drive.id });

  revalidatePath("/", "layout");
  redirect(`/drives/${created!.id}?saved=1`);
}

export async function joinDrive(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("driveId"));
  if (!id.success) return fail(GONE);

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    const row = await lockDrive(tx, id.data);
    if (!row) return GONE;
    if (row.organiserId === user.id) return "You're the organiser, so you're already part of it.";

    const block = getJoinBlock(row);
    if (block) return block;

    await tx
      .insert(driveParticipant)
      .values({ driveId: row.id, userId: user.id })
      .onConflictDoNothing();
    return null;
  });

  revalidatePath("/", "layout");
  return problem ? fail(problem) : { status: "success" };
}

export async function leaveDrive(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("driveId"));
  if (!id.success) return fail(GONE);

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    const row = await lockDrive(tx, id.data);
    if (!row) return GONE;
    // The list is part of the evidence once the organiser has logged the drive.
    if (row.isLogged) return "This drive was already logged, so the list can't change.";

    await tx
      .delete(driveParticipant)
      .where(and(eq(driveParticipant.driveId, row.id), eq(driveParticipant.userId, user.id)));
    return null;
  });

  revalidatePath("/", "layout");
  return problem ? fail(problem) : { status: "success" };
}

/** For the organiser, and for staff when a drive breaks the rules or isn't safe. */
export async function cancelDrive(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = cancelDriveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return describeIssues(parsed.error);
  const { driveId, reason } = parsed.data;

  const problem = await db.transaction(async (tx): Promise<string | null> => {
    const row = await lockDrive(tx, driveId);
    const isOrganiser = row?.organiserId === user.id;
    if (!row || (!isOrganiser && !hasRole(user.role as Role, "moderator"))) return GONE;
    if (row.phase === "cancelled") return "This drive was already cancelled.";
    if (row.phase === "finished" || row.isLogged) return "This drive is over.";

    await tx
      .update(drive)
      .set({ cancelledAt: new Date(), cancelReason: reason })
      .where(eq(drive.id, driveId));
    if (!isOrganiser) {
      await tx.insert(auditLog).values({
        actorId: user.id,
        event: "drive_cancelled",
        subjectId: driveId,
        details: { title: row.title, reason },
      });
    }
    return null;
  });

  if (problem) return fail(problem);
  revalidatePath("/", "layout");
  return { status: "success" };
}
