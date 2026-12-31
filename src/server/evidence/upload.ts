import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Transaction } from "@/db";
import { evidencePhoto } from "@/db/schema";
import { MAX_PHOTO_BYTES, PHOTO_KINDS, type PhotoKind } from "@/lib/evidence";
import { photoMetadataSchema } from "@/lib/validation";
import { InvalidImageError, processImage } from "./images";
import { deletePhotoFiles, savePhotoFiles } from "./storage";

export class SamePhotoError extends Error {}

export type PreparedPhoto = Omit<typeof evidencePhoto.$inferInsert, "actionId"> & {
  files: { full: Buffer; thumbnail: Buffer };
};

export type PreparedPhotos =
  | { ok: true; photos: PreparedPhoto[] }
  | { ok: false; fieldErrors: Partial<Record<PhotoKind, string[]>> };

/** Checks and re-encodes the photos in a form. Nothing is stored yet. */
export async function preparePhotos(formData: FormData): Promise<PreparedPhotos> {
  const photos: PreparedPhoto[] = [];
  const fieldErrors: Partial<Record<PhotoKind, string[]>> = {};

  for (const kind of PHOTO_KINDS) {
    const file = formData.get(kind);
    if (!(file instanceof File) || file.size === 0) continue;

    try {
      if (file.size > MAX_PHOTO_BYTES) throw new InvalidImageError("The photo is too large.");

      const image = await processImage(Buffer.from(await file.arrayBuffer()));
      const metadata = photoMetadataSchema.parse({
        takenAt: formData.get(`${kind}TakenAt`),
        latitude: formData.get(`${kind}Latitude`),
        longitude: formData.get(`${kind}Longitude`),
      });

      photos.push({
        kind,
        storageKey: `evidence/${randomUUID()}`,
        sha256: image.sha256,
        width: image.width,
        height: image.height,
        ...metadata,
        files: { full: image.full, thumbnail: image.thumbnail },
      });
    } catch (error) {
      if (!(error instanceof InvalidImageError)) throw error;
      fieldErrors[kind] = [error.message];
    }
  }

  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, photos };
}

/**
 * Stores the files, then runs the database change. If the change fails, the new
 * files are removed. If it succeeds, the files it replaced are removed.
 */
export async function withStoredPhotos<T>(
  photos: PreparedPhoto[],
  change: () => Promise<{ result: T; replacedKeys: string[] }>,
): Promise<T> {
  const newKeys = photos.map((photo) => photo.storageKey);
  try {
    await Promise.all(photos.map((photo) => savePhotoFiles(photo.storageKey, photo.files)));
    const { result, replacedKeys } = await change();
    await deletePhotoFiles(replacedKeys);
    return result;
  } catch (error) {
    await deletePhotoFiles(newKeys);
    throw error;
  }
}

/** Adds photos to an action, replacing any of the same kind. Returns the replaced keys. */
export async function attachPhotos(
  tx: Transaction,
  actionId: string,
  photos: PreparedPhoto[],
): Promise<string[]> {
  const existing = await tx
    .select()
    .from(evidencePhoto)
    .where(eq(evidencePhoto.actionId, actionId));
  const replaced = existing.filter((old) => photos.some((photo) => photo.kind === old.kind));

  for (const old of replaced) await tx.delete(evidencePhoto).where(eq(evidencePhoto.id, old.id));
  for (const photo of photos) {
    await tx.insert(evidencePhoto).values({
      actionId,
      kind: photo.kind,
      storageKey: photo.storageKey,
      sha256: photo.sha256,
      width: photo.width,
      height: photo.height,
      takenAt: photo.takenAt,
      latitude: photo.latitude,
      longitude: photo.longitude,
    });
  }

  const kept = existing.filter((old) => !replaced.includes(old));
  const hashes = [...kept, ...photos].map((photo) => photo.sha256);
  if (new Set(hashes).size < hashes.length) throw new SamePhotoError();

  return replaced.map((old) => old.storageKey);
}
