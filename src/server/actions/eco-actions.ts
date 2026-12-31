"use server";

import { and, count, eq, gte, inArray, isNull, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db, type Transaction } from "@/db";
import { drive, driveParticipant, ecoAction, evidencePhoto } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { createActionSchema } from "@/lib/validation";
import { runPhotoChecks } from "@/server/checks/run";
import { deletePhotoFiles, StorageError } from "@/server/evidence/storage";
import {
  attachPhotos,
  preparePhotos,
  SamePhotoError,
  withStoredPhotos,
} from "@/server/evidence/upload";
import { getDriveToLog } from "@/server/queries/drives";
import { describeIssues, fail, failFields } from "./form-errors";
import type { FormState } from "./form-state";

const DAILY_LIMIT = 10;
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const SAME_PHOTO = failFields({
  after: ["This is the same photo as the one before. Choose a different one."],
});

const DRIVE_CLOSED = fail(
  "This drive was already logged or cancelled. Open it to see what changed.",
);

class DriveClosedError extends Error {}

/** Failures the user can do something about. Anything else is a bug and reaches the error page. */
function describePhotoFailure(error: unknown): FormState {
  if (error instanceof SamePhotoError) return SAME_PHOTO;
  if (error instanceof DriveClosedError) return DRIVE_CLOSED;
  if (error instanceof StorageError) {
    console.error("Could not store photos", error);
    return fail("Your photos couldn't be uploaded. Try again in a minute.");
  }
  throw error;
}

/** Saves who came. The lock stops the drive from being cancelled or logged twice meanwhile. */
async function recordAttendance(tx: Transaction, driveId: string, attendeeIds: string[]) {
  await tx.select({ id: drive.id }).from(drive).where(eq(drive.id, driveId)).for("update");
  const [open] = await tx
    .select({ id: drive.id })
    .from(drive)
    .leftJoin(ecoAction, eq(ecoAction.driveId, drive.id))
    .where(and(eq(drive.id, driveId), isNull(drive.cancelledAt), isNull(ecoAction.id)));
  if (!open) throw new DriveClosedError();

  await tx
    .update(driveParticipant)
    .set({ attended: inArray(driveParticipant.userId, attendeeIds) as SQL<boolean> })
    .where(eq(driveParticipant.driveId, driveId));
}

export async function createAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const driveId = formData.get("driveId");
  const loggedDrive = driveId ? await getDriveToLog(String(driveId), user.id) : null;
  if (driveId && !loggedDrive) return DRIVE_CLOSED;

  const parsed = createActionSchema.safeParse({
    ...Object.fromEntries(formData),
    ...(loggedDrive && { type: loggedDrive.type, occurredOn: loggedDrive.date }),
  });

  if (!parsed.success) {
    return describeIssues(parsed.error);
  }

  const ticked = new Set(formData.getAll("attendee"));
  const attendeeIds = (loggedDrive?.participants ?? [])
    .map((participant) => participant.id)
    .filter((id) => ticked.has(id));
  if (parsed.data.participants < attendeeIds.length + 1) {
    return failFields({
      participants: [
        `You ticked ${attendeeIds.length}, so with you it's at least ${attendeeIds.length + 1}`,
      ],
    });
  }

  const [recent] = await db
    .select({ total: count() })
    .from(ecoAction)
    .where(
      and(
        eq(ecoAction.userId, user.id),
        gte(ecoAction.createdAt, new Date(Date.now() - DAY_IN_MS)),
      ),
    );

  if ((recent?.total ?? 0) >= DAILY_LIMIT) {
    return fail(`You can log ${DAILY_LIMIT} actions in 24 hours. Try again later.`);
  }

  const prepared = await preparePhotos(formData);
  if (!prepared.ok) {
    return failFields(prepared.fieldErrors);
  }

  let actionId: string;
  try {
    actionId = await withStoredPhotos(prepared.photos, () =>
      db.transaction(async (tx) => {
        if (loggedDrive) await recordAttendance(tx, loggedDrive.id, attendeeIds);
        const [action] = await tx
          .insert(ecoAction)
          .values({ ...parsed.data, userId: user.id, driveId: loggedDrive?.id })
          .returning({ id: ecoAction.id });
        await attachPhotos(tx, action!.id, prepared.photos);
        return { result: action!.id, replacedKeys: [] };
      }),
    );
  } catch (error) {
    return describePhotoFailure(error);
  }

  // The checks help the moderator later, so the citizen doesn't wait for them.
  after(() => runPhotoChecks(actionId));
  revalidatePath("/", "layout");
  redirect(`/actions/${actionId}?saved=1`);
}

const actionIdSchema = z.uuid();

class NotEditableError extends Error {}

/** Locks the user's own action until the transaction ends, so nobody can decide on it meanwhile. */
async function lockPendingAction(tx: Transaction, actionId: string, userId: string) {
  const [action] = await tx
    .select({ id: ecoAction.id })
    .from(ecoAction)
    .where(
      and(
        eq(ecoAction.id, actionId),
        eq(ecoAction.userId, userId),
        eq(ecoAction.status, "pending"),
      ),
    )
    .for("update");
  return action;
}

/** Adds or replaces photos on the user's own action while it is still pending. */
export async function savePhotos(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = actionIdSchema.safeParse(formData.get("actionId"));
  if (!id.success) return fail("This action no longer exists.");

  const prepared = await preparePhotos(formData);
  if (!prepared.ok) {
    return failFields(prepared.fieldErrors);
  }
  if (prepared.photos.length === 0) return fail("Choose a photo first.");

  try {
    await withStoredPhotos(prepared.photos, () =>
      db.transaction(async (tx) => {
        const action = await lockPendingAction(tx, id.data, user.id);
        if (!action) throw new NotEditableError();

        return {
          result: undefined,
          replacedKeys: await attachPhotos(tx, action.id, prepared.photos),
        };
      }),
    );
  } catch (error) {
    if (error instanceof NotEditableError) {
      return fail("Photos can only be changed while an action is pending.");
    }
    return describePhotoFailure(error);
  }

  after(() => runPhotoChecks(id.data));
  revalidatePath("/", "layout");
  return { status: "success", message: "Photos saved." };
}

/** Citizens can withdraw their own actions until a decision has been made. */
export async function withdrawAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = actionIdSchema.safeParse(formData.get("actionId"));
  if (!id.success) return;

  const storageKeys = await db.transaction(async (tx) => {
    const action = await lockPendingAction(tx, id.data, user.id);
    if (!action) return null;

    const photos = await tx
      .select({ storageKey: evidencePhoto.storageKey })
      .from(evidencePhoto)
      .where(eq(evidencePhoto.actionId, action.id));
    await tx.delete(ecoAction).where(eq(ecoAction.id, action.id));
    return photos.map((photo) => photo.storageKey);
  });

  if (!storageKeys) return;
  await deletePhotoFiles(storageKeys);
  revalidatePath("/", "layout");
  redirect("/actions?withdrawn=1");
}
