import type { ActionType } from "./action-types";

export const PHOTO_KINDS = ["before", "after"] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export const LOCATION_SOURCES = ["device", "photo", "map"] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

/** Limit for one photo after the browser has compressed it. */
export const MAX_PHOTO_BYTES = 1_900_000;

/** A talk has no "before" to compare with, so one photo of the session is enough. */
export function getRequiredPhotos(type: ActionType): readonly PhotoKind[] {
  return type === "awareness_drive" ? ["after"] : PHOTO_KINDS;
}

export function getPhotoLabel(type: ActionType | null, kind: PhotoKind): string {
  if (type === "awareness_drive") return "Photo of the session";
  return kind === "before" ? "Before" : "After";
}

export function hasRequiredPhotos(type: ActionType, kinds: readonly PhotoKind[]): boolean {
  return getRequiredPhotos(type).every((kind) => kinds.includes(kind));
}
