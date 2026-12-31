import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { evidencePhoto, photoCheck, photoPairCheck } from "@/db/schema";
import { comparePlaces, isUnchanged, MODEL_VERSION } from "@/lib/photo-checks";
import { readPhotoFile } from "@/server/evidence/storage";
import { analysePhoto } from "./model";

async function analyseStoredPhoto(photo: { id: string; storageKey: string }) {
  const thumbnail = await readPhotoFile(photo.storageKey, "thumbnail");
  if (!thumbnail) throw new Error(`The file of photo ${photo.id} is missing`);
  return analysePhoto(thumbnail);
}

async function checkPhotos(actionId: string): Promise<void> {
  const photos = await db
    .select({
      id: evidencePhoto.id,
      kind: evidencePhoto.kind,
      storageKey: evidencePhoto.storageKey,
    })
    .from(evidencePhoto)
    .where(eq(evidencePhoto.actionId, actionId));

  // Comparing a pair needs both photos in memory, so a changed action is checked as a whole.
  const checked = await Promise.all(
    photos.map(async (photo) => ({ ...photo, analysis: await analyseStoredPhoto(photo) })),
  );
  const before = checked.find((photo) => photo.kind === "before");
  const after = checked.find((photo) => photo.kind === "after");

  await db.transaction(async (tx) => {
    for (const { id, analysis } of checked) {
      const { appearance, layout, typeScores } = analysis;
      const values = { modelVersion: MODEL_VERSION, appearance, layout, typeScores };
      await tx
        .insert(photoCheck)
        .values({ photoId: id, ...values })
        .onConflictDoUpdate({ target: photoCheck.photoId, set: values });
    }
    if (before && after) {
      const values = {
        modelVersion: MODEL_VERSION,
        placeMatch: comparePlaces(before.analysis.cells, after.analysis.cells),
        isSamePhoto: isUnchanged(before.analysis.cells, after.analysis.cells),
      };
      await tx
        .insert(photoPairCheck)
        .values({ beforeId: before.id, afterId: after.id, ...values })
        .onConflictDoUpdate({
          target: [photoPairCheck.beforeId, photoPairCheck.afterId],
          set: values,
        });
    }
  });
}

/**
 * Checks an action's photos and saves the results. Returns false instead of throwing, because a
 * review works without the checks and a moderator can repeat them.
 */
export async function runPhotoChecks(actionId: string): Promise<boolean> {
  try {
    await checkPhotos(actionId);
    return true;
  } catch (error) {
    console.error(`Could not check the photos of action ${actionId}`, error);
    return false;
  }
}

/** Actions with a photo that the current model hasn't seen. */
export async function getUncheckedActionIds(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ actionId: evidencePhoto.actionId })
    .from(evidencePhoto)
    .leftJoin(
      photoCheck,
      and(eq(photoCheck.photoId, evidencePhoto.id), eq(photoCheck.modelVersion, MODEL_VERSION)),
    )
    .where(isNull(photoCheck.photoId));
  return rows.map((row) => row.actionId);
}
