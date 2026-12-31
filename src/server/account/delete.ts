import "server-only";
import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { db, type Transaction } from "@/db";
import { drive, driveParticipant, ecoAction, evidencePhoto, pointEntry, user } from "@/db/schema";
import { FORMER_MEMBER_ID } from "@/lib/account";
import { deletePhotoFiles } from "@/server/evidence/storage";

const REMOVED_TEXT = "The author deleted their account, so the photos and description are gone.";

/**
 * Hands drives that other people joined to a nameless stand-in, so nobody else loses points. Only
 * the title, kind of work, place, date and number of people stay.
 */
async function keepSharedDrives(tx: Transaction, userId: string) {
  const joined = await tx
    .selectDistinct({ id: drive.id })
    .from(drive)
    .innerJoin(driveParticipant, eq(driveParticipant.driveId, drive.id))
    .where(eq(drive.organiserId, userId));
  if (joined.length === 0) return;
  const driveIds = joined.map((row) => row.id);

  await tx
    .insert(user)
    // Not a real address, so nobody can sign up with it.
    .values({ id: FORMER_MEMBER_ID, name: "Former member", email: FORMER_MEMBER_ID })
    .onConflictDoNothing();

  const earned = await tx
    .selectDistinct({ id: ecoAction.id, driveId: ecoAction.driveId })
    .from(ecoAction)
    .innerJoin(
      pointEntry,
      and(eq(pointEntry.actionId, ecoAction.id), ne(pointEntry.userId, userId)),
    )
    .where(and(eq(ecoAction.userId, userId), isNotNull(ecoAction.driveId)));
  const earnedIds = earned.map((row) => row.id);
  if (earnedIds.length > 0) {
    await tx.delete(evidencePhoto).where(inArray(evidencePhoto.actionId, earnedIds));
    await tx
      .update(ecoAction)
      .set({ userId: FORMER_MEMBER_ID, description: REMOVED_TEXT })
      .where(inArray(ecoAction.id, earnedIds));
  }

  await tx
    .update(drive)
    .set({ organiserId: FORMER_MEMBER_ID, description: "The organiser deleted their account." })
    .where(inArray(drive.id, driveIds));

  const earnedDriveIds = earned.map((row) => row.driveId);
  const unfinishedIds = driveIds.filter((id) => !earnedDriveIds.includes(id));
  if (unfinishedIds.length > 0) {
    await tx
      .update(drive)
      .set({
        cancelledAt: sql`coalesce(${drive.cancelledAt}, now())`,
        cancelReason: "The organiser deleted their account.",
      })
      .where(inArray(drive.id, unfinishedIds));
  }
}

/** Deletes a person with everything they added. Returns a problem if it can't be done yet. */
export async function deleteAccount(userId: string): Promise<string | null> {
  const result = await db.transaction(async (tx) => {
    // Locked in one order, so two admins who leave at once can't both be let go.
    const admins = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, "admin"))
      .orderBy(user.id)
      .for("update");
    if (admins.length === 1 && admins[0]!.id === userId) {
      return { problem: "You're the only admin. Make someone else an admin first." };
    }
    // Stops an upload in another tab from adding photos that would be left behind.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");

    const photos = await tx
      .select({ storageKey: evidencePhoto.storageKey })
      .from(evidencePhoto)
      .innerJoin(ecoAction, eq(ecoAction.id, evidencePhoto.actionId))
      .where(eq(ecoAction.userId, userId));
    await keepSharedDrives(tx, userId);
    await tx.delete(user).where(eq(user.id, userId));
    return { storageKeys: photos.map((photo) => photo.storageKey) };
  });

  if ("problem" in result) return result.problem!;
  await deletePhotoFiles(result.storageKeys);
  return null;
}
