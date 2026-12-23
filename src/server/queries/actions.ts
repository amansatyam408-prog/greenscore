import "server-only";
import { and, asc, count, desc, eq, inArray, ne, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { ecoAction, evidencePhoto, pointEntry, reviewDecision, user } from "@/db/schema";
import { type ActionType } from "@/lib/action-types";
import { hasRequiredPhotos, type PhotoKind } from "@/lib/evidence";
import { approximate, type Coordinates } from "@/lib/geo";
import {
  canAppeal,
  getAppealDeadline,
  getDecisionBlock,
  getReviewFlags,
  type ActionStatus,
} from "@/lib/review";
import { hasRole, type Role } from "@/lib/roles";

const PRIVATE_NAME = "Private citizen";

const actionColumns = {
  id: ecoAction.id,
  type: ecoAction.type,
  description: ecoAction.description,
  locationName: ecoAction.locationName,
  occurredOn: ecoAction.occurredOn,
  participants: ecoAction.participants,
  status: ecoAction.status,
  createdAt: ecoAction.createdAt,
  points: pointEntry.points,
  authorName: user.name,
  authorIsPublic: user.isPublic,
};

export type PhotoSummary = { id: string; kind: PhotoKind };

export async function selectActions({
  where,
  orderBy,
  limit,
}: {
  where: SQL | undefined;
  orderBy: SQL[];
  limit: number;
}) {
  const rows = await db
    .select(actionColumns)
    .from(ecoAction)
    .innerJoin(user, eq(user.id, ecoAction.userId))
    .leftJoin(pointEntry, eq(pointEntry.actionId, ecoAction.id))
    .where(where)
    .orderBy(...orderBy)
    .limit(limit);

  if (rows.length === 0) return [];

  const photos = await db
    .select({ id: evidencePhoto.id, kind: evidencePhoto.kind, actionId: evidencePhoto.actionId })
    .from(evidencePhoto)
    .where(
      inArray(
        evidencePhoto.actionId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(evidencePhoto.kind));

  return rows.map((row) => {
    const ownPhotos: PhotoSummary[] = photos
      .filter((photo) => photo.actionId === row.id)
      .map(({ id, kind }) => ({ id, kind }));

    return {
      ...row,
      photos: ownPhotos,
      needsPhotos:
        row.status === "pending" &&
        !hasRequiredPhotos(
          row.type,
          ownPhotos.map((photo) => photo.kind),
        ),
    };
  });
}

export type ActionRecord = Awaited<ReturnType<typeof selectActions>>[number];

export function getUserActions(userId: string, limit = 100) {
  return selectActions({
    where: eq(ecoAction.userId, userId),
    orderBy: [desc(ecoAction.createdAt)],
    limit,
  });
}

const approvedOfType = (type?: ActionType) =>
  and(eq(ecoAction.status, "approved"), type ? eq(ecoAction.type, type) : undefined);

/** Approved actions only, with the names of private citizens removed. */
export async function getPublicFeed({
  type,
  limit = 50,
}: { type?: ActionType; limit?: number } = {}) {
  const rows = await selectActions({
    where: approvedOfType(type),
    orderBy: [desc(ecoAction.occurredOn), desc(ecoAction.createdAt)],
    limit,
  });

  return rows.map((row) => (row.authorIsPublic ? row : { ...row, authorName: PRIVATE_NAME }));
}

/** Approximate positions of approved actions for the community map. */
export async function getMapPoints(type?: ActionType, limit = 500) {
  const rows = await db
    .select({
      id: ecoAction.id,
      type: ecoAction.type,
      locationName: ecoAction.locationName,
      occurredOn: ecoAction.occurredOn,
      latitude: ecoAction.latitude,
      longitude: ecoAction.longitude,
    })
    .from(ecoAction)
    .where(approvedOfType(type))
    .orderBy(desc(ecoAction.occurredOn))
    .limit(limit);

  return rows.flatMap(({ latitude, longitude, ...row }) =>
    latitude === null || longitude === null
      ? []
      : [{ ...row, ...approximate({ latitude, longitude }) }],
  );
}

/**
 * One action, limited to what this viewer may see. The author and staff see
 * everything. Others see approved actions only, without exact positions.
 */
export async function getActionForViewer(actionId: string, viewer: { id: string; role: Role }) {
  const action = await db.query.ecoAction.findFirst({
    where: eq(ecoAction.id, actionId),
    with: {
      user: { columns: { name: true, isPublic: true } },
      pointEntry: { columns: { points: true } },
      photos: { orderBy: asc(evidencePhoto.kind) },
      decisions: {
        orderBy: asc(reviewDecision.isAppeal),
        with: { reviewer: { columns: { name: true } } },
      },
      appeal: true,
    },
  });
  if (!action) return null;

  const isOwner = action.userId === viewer.id;
  const isStaff = hasRole(viewer.role, "moderator");
  const hasFullAccess = isOwner || isStaff;
  if (!hasFullAccess && action.status !== "approved") return null;

  const { latitude, longitude } = action;
  const exactPosition: Coordinates | null =
    latitude === null || longitude === null ? null : { latitude, longitude };

  const needsPhotos =
    action.status === "pending" &&
    !hasRequiredPhotos(
      action.type,
      action.photos.map((photo) => photo.kind),
    );
  const photos = action.photos.map((photo) => ({
    id: photo.id,
    kind: photo.kind,
    width: photo.width,
    height: photo.height,
    takenAt: hasFullAccess ? photo.takenAt : null,
    position:
      hasFullAccess && photo.latitude !== null && photo.longitude !== null
        ? { latitude: photo.latitude, longitude: photo.longitude }
        : null,
  }));
  const [firstDecision] = action.decisions;

  return {
    id: action.id,
    type: action.type,
    description: action.description,
    locationName: action.locationName,
    occurredOn: action.occurredOn,
    participants: action.participants,
    status: action.status,
    createdAt: action.createdAt,
    points: action.pointEntry?.points ?? null,
    authorName: hasFullAccess || action.user.isPublic ? action.user.name : PRIVATE_NAME,
    isOwner,
    hasFullAccess,
    position: exactPosition && (hasFullAccess ? exactPosition : approximate(exactPosition)),
    locationSource: hasFullAccess ? action.locationSource : null,
    locationAccuracy: hasFullAccess ? action.locationAccuracy : null,
    needsPhotos,
    photos,
    /** The review history, for the author and staff. Only staff see who decided. */
    decisions: hasFullAccess
      ? action.decisions.map(({ id, outcome, reason, note, isAppeal, createdAt, reviewer }) => ({
          id,
          outcome,
          reason,
          note,
          isAppeal,
          createdAt,
          reviewerName: isStaff ? (reviewer?.name ?? "Deleted user") : null,
        }))
      : [],
    appeal: hasFullAccess && action.appeal,
    appealDeadline:
      isOwner &&
      firstDecision &&
      canAppeal({
        status: action.status,
        hasAppeal: action.appeal !== null,
        decidedAt: firstDecision.createdAt,
      })
        ? getAppealDeadline(firstDecision.createdAt)
        : null,
    /** Present for staff only. */
    review: isStaff
      ? {
          block: getDecisionBlock({
            status: action.status,
            ownerId: action.userId,
            reviewerId: viewer.id,
            rejectedById: firstDecision?.reviewerId ?? null,
            needsPhotos,
          }),
          flags: getReviewFlags({
            occurredOn: action.occurredOn,
            position: exactPosition,
            photos,
          }),
          reusedPhotos: await findReusedPhotos(action.id, action.photos),
        }
      : null,
  };
}

export type ActionDetails = NonNullable<Awaited<ReturnType<typeof getActionForViewer>>>;

/** Other actions that contain exactly the same photo. */
async function findReusedPhotos(
  actionId: string,
  photos: { kind: PhotoKind; sha256: string }[],
): Promise<{ kind: PhotoKind; actionId: string }[]> {
  if (photos.length === 0) return [];

  const matches = await db
    .selectDistinct({ sha256: evidencePhoto.sha256, actionId: evidencePhoto.actionId })
    .from(evidencePhoto)
    .where(
      and(
        ne(evidencePhoto.actionId, actionId),
        inArray(
          evidencePhoto.sha256,
          photos.map((photo) => photo.sha256),
        ),
      ),
    )
    .limit(5);

  return matches.flatMap((match) =>
    photos
      .filter((photo) => photo.sha256 === match.sha256)
      .map((photo) => ({ kind: photo.kind, actionId: match.actionId })),
  );
}

/** Finds a photo's file, or null if this viewer may not open it. */
export async function getPhotoForViewer(photoId: string, viewer: { id: string; role: Role }) {
  const [photo] = await db
    .select({
      storageKey: evidencePhoto.storageKey,
      ownerId: ecoAction.userId,
      status: ecoAction.status,
    })
    .from(evidencePhoto)
    .innerJoin(ecoAction, eq(ecoAction.id, evidencePhoto.actionId))
    .where(eq(evidencePhoto.id, photoId));

  if (!photo) return null;
  const canView =
    photo.status === "approved" || photo.ownerId === viewer.id || hasRole(viewer.role, "moderator");

  return canView ? photo : null;
}

export async function getStatusCounts(userId?: string) {
  const rows = await db
    .select({ status: ecoAction.status, total: count() })
    .from(ecoAction)
    .where(userId ? eq(ecoAction.userId, userId) : undefined)
    .groupBy(ecoAction.status);

  const counts: Record<ActionStatus, number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
    appealed: 0,
  };
  for (const row of rows) counts[row.status] = row.total;
  return counts;
}
