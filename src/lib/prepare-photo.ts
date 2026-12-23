import { MAX_PHOTO_BYTES } from "./evidence";
import type { Coordinates } from "./geo";

const MAX_SIDE = 1600;
const QUALITY_STEPS = [0.82, 0.68, 0.5];

export type PreparedPhoto = { file: File; takenAt: Date | null; position: Coordinates | null };

async function readMetadata(file: File): Promise<Pick<PreparedPhoto, "takenAt" | "position">> {
  try {
    const { default: exifr } = await import("exifr");
    const [tags, gps] = await Promise.all([
      exifr.parse(file, ["DateTimeOriginal"]),
      exifr.gps(file),
    ]);
    const takenAt: unknown = tags?.DateTimeOriginal;
    const hasPosition = Number.isFinite(gps?.latitude) && Number.isFinite(gps?.longitude);

    return {
      takenAt: takenAt instanceof Date && !Number.isNaN(takenAt.getTime()) ? takenAt : null,
      position: hasPosition ? { latitude: gps.latitude, longitude: gps.longitude } : null,
    };
  } catch {
    // Screenshots and photos sent over chat apps usually have no metadata.
    return { takenAt: null, position: null };
  }
}

/**
 * Shrinks a phone photo to a few hundred kilobytes so it uploads on a slow connection.
 * Compression removes the metadata, so that is read first.
 */
export async function preparePhoto(original: File): Promise<PreparedPhoto> {
  const metadata = await readMetadata(original);
  const bitmap = await createImageBitmap(original).catch(() => {
    throw new Error("This photo can't be opened here. Try a JPG or PNG.");
  });

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of QUALITY_STEPS) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (blob && blob.size <= MAX_PHOTO_BYTES) {
      return { file: new File([blob], "photo.jpg", { type: "image/jpeg" }), ...metadata };
    }
  }
  throw new Error("This photo is too large. Choose a different one.");
}
