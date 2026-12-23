import "server-only";
import { and, asc, count, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { ecoAction, evidencePhoto, pointEntry, user } from "@/db/schema";
import { ACTION_TYPES, type ActionType } from "@/lib/action-types";
import { getRequiredPhotos, hasRequiredPhotos, type PhotoKind } from "@/lib/evidence";
import { approximate, type Coordinates } from "@/lib/geo";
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

async function selectActions({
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

/** True for actions that have every photo their type requires. */
const hasPhotosForReview = or(
  ...ACTION_TYPES.map((type) => {
    const required = getRequiredPhotos(type);
    const found = db
      .select({ total: count() })
      .from(evidencePhoto)
      .where(and(eq(evidencePhoto.actionId, ecoAction.id), inArray(evidencePhoto.kind, required)));
    return and(eq(ecoAction.type, type), sql`(${found}) = ${required.length}`);
  }),
);

/** Oldest first, so nobody waits longer than the people behind them. */
export async function getReviewQueue(limit = 100) {
  const isPending = eq(ecoAction.status, "pending");
  const [actions, incompleteCount] = await Promise.all([
    selectActions({
      where: and(isPending, hasPhotosForReview),
      orderBy: [asc(ecoAction.createdAt)],
      limit,
    }),
    db.$count(ecoAction, and(isPending, sql`not (${hasPhotosForReview})`)),
  ]);

  return { actions, incompleteCount };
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
    },
  });
  if (!action) return null;

  const isOwner = action.userId === viewer.id;
  const hasFullAccess = isOwner || hasRole(viewer.role, "moderator");
  if (!hasFullAccess && action.status !== "approved") return null;

  const { latitude, longitude } = action;
  const exactPosition: Coordinates | null =
    latitude === null || longitude === null ? null : { latitude, longitude };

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
    needsPhotos:
      action.status === "pending" &&
      !hasRequiredPhotos(
        action.type,
        action.photos.map((photo) => photo.kind),
      ),
    photos: action.photos.map((photo) => ({
      id: photo.id,
      kind: photo.kind,
      width: photo.width,
      height: photo.height,
      takenAt: hasFullAccess ? photo.takenAt : null,
      position:
        hasFullAccess && photo.latitude !== null && photo.longitude !== null
          ? { latitude: photo.latitude, longitude: photo.longitude }
          : null,
    })),
  };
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

  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) counts[row.status] = row.total;
  return counts;
}
