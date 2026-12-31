import "server-only";
import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  driveParticipant,
  ecoAction,
  evidencePhoto,
  photoCheck,
  photoPairCheck,
} from "@/db/schema";
import type { Coordinates } from "@/lib/geo";
import {
  MAX_APPEARANCE_DIFFERENCE,
  MAX_LAYOUT_DIFFERENCE,
  MODEL_VERSION,
} from "@/lib/photo-checks";
import { getReviewFlags, getRisk, type ReviewFlag, type Risk } from "@/lib/review-flags";

export type Assessment = {
  flags: ReviewFlag[];
  risk: Risk;
  /** False while the automated checks are running, or after they failed. */
  isChecked: boolean;
};

const toPosition = (row: {
  latitude: number | null;
  longitude: number | null;
}): Coordinates | null =>
  row.latitude === null || row.longitude === null
    ? null
    : { latitude: row.latitude, longitude: row.longitude };

/** Photos in other actions that are the same file, or that the model takes for a copy. */
function findCopies(actionIds: string[]) {
  const other = alias(evidencePhoto, "other");
  const otherCheck = alias(photoCheck, "other_check");

  return db
    .selectDistinct({
      actionId: evidencePhoto.actionId,
      kind: evidencePhoto.kind,
      otherActionId: other.actionId,
      isEarlier: sql<boolean>`${other.createdAt} < ${evidencePhoto.createdAt}`,
    })
    .from(evidencePhoto)
    .innerJoin(other, ne(other.actionId, evidencePhoto.actionId))
    .leftJoin(photoCheck, eq(photoCheck.photoId, evidencePhoto.id))
    .leftJoin(
      otherCheck,
      and(eq(otherCheck.photoId, other.id), eq(otherCheck.modelVersion, photoCheck.modelVersion)),
    )
    .where(
      and(
        inArray(evidencePhoto.actionId, actionIds),
        or(
          eq(other.sha256, evidencePhoto.sha256),
          sql`bit_count(${otherCheck.appearance} # ${photoCheck.appearance}) <= ${MAX_APPEARANCE_DIFFERENCE}`,
          sql`bit_count(${otherCheck.layout} # ${photoCheck.layout}) <= ${MAX_LAYOUT_DIFFERENCE}`,
        ),
      ),
    );
}

/** Actions of the same kind and day where a drive's list would pay someone a second time. */
function findSameDayActions(actionIds: string[]) {
  const other = alias(ecoAction, "other");
  const isAuthorOnOtherList = and(
    eq(driveParticipant.driveId, other.driveId),
    eq(driveParticipant.userId, ecoAction.userId),
  );
  const isOtherAuthorOnList = and(
    eq(driveParticipant.driveId, ecoAction.driveId),
    eq(driveParticipant.userId, other.userId),
  );

  return db
    .selectDistinct({
      actionId: ecoAction.id,
      otherActionId: other.id,
      isAuthor: sql<boolean>`${driveParticipant.userId} = ${ecoAction.userId}`,
    })
    .from(ecoAction)
    .innerJoin(
      other,
      and(
        ne(other.id, ecoAction.id),
        eq(other.type, ecoAction.type),
        eq(other.occurredOn, ecoAction.occurredOn),
        ne(other.status, "rejected"),
      ),
    )
    .innerJoin(
      driveParticipant,
      and(eq(driveParticipant.attended, true), or(isAuthorOnOtherList, isOtherAuthorOnList)),
    )
    .where(inArray(ecoAction.id, actionIds));
}

/** Everything that a moderator should know before deciding, for each of these actions. */
export async function getAssessments(actionIds: string[]): Promise<Map<string, Assessment>> {
  if (actionIds.length === 0) return new Map();

  const [actions, photos, pairs, copies, sameDay] = await Promise.all([
    db
      .select({
        id: ecoAction.id,
        type: ecoAction.type,
        occurredOn: ecoAction.occurredOn,
        latitude: ecoAction.latitude,
        longitude: ecoAction.longitude,
      })
      .from(ecoAction)
      .where(inArray(ecoAction.id, actionIds)),
    db
      .select({
        id: evidencePhoto.id,
        actionId: evidencePhoto.actionId,
        kind: evidencePhoto.kind,
        takenAt: evidencePhoto.takenAt,
        latitude: evidencePhoto.latitude,
        longitude: evidencePhoto.longitude,
        typeScores: photoCheck.typeScores,
      })
      .from(evidencePhoto)
      .leftJoin(
        photoCheck,
        and(eq(photoCheck.photoId, evidencePhoto.id), eq(photoCheck.modelVersion, MODEL_VERSION)),
      )
      .where(inArray(evidencePhoto.actionId, actionIds))
      .orderBy(asc(evidencePhoto.kind)),
    db
      .select({
        actionId: evidencePhoto.actionId,
        placeMatch: photoPairCheck.placeMatch,
        isSamePhoto: photoPairCheck.isSamePhoto,
      })
      .from(photoPairCheck)
      .innerJoin(evidencePhoto, eq(evidencePhoto.id, photoPairCheck.afterId))
      .where(
        and(
          inArray(evidencePhoto.actionId, actionIds),
          eq(photoPairCheck.modelVersion, MODEL_VERSION),
        ),
      ),
    findCopies(actionIds),
    findSameDayActions(actionIds),
  ]);

  return new Map(
    actions.map((action) => {
      const ownPhotos = photos.filter((photo) => photo.actionId === action.id);
      const pair = pairs.find((candidate) => candidate.actionId === action.id) ?? null;
      const flags = getReviewFlags({
        type: action.type,
        occurredOn: action.occurredOn,
        position: toPosition(action),
        photos: ownPhotos.map((photo) => ({ ...photo, position: toPosition(photo) })),
        pair,
        copies: copies
          .filter((copy) => copy.actionId === action.id)
          .map(({ kind, otherActionId, isEarlier }) => ({
            kind,
            actionId: otherActionId,
            isEarlier,
          })),
        sameDay: sameDay
          .filter((match) => match.actionId === action.id)
          .map(({ otherActionId, isAuthor }) => ({ actionId: otherActionId, isAuthor })),
      });
      const isChecked =
        ownPhotos.every((photo) => photo.typeScores !== null) &&
        (ownPhotos.length < 2 || pair !== null);

      return [action.id, { flags, risk: getRisk(flags), isChecked }];
    }),
  );
}
