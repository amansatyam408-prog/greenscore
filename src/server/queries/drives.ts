import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  gte,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { drive, driveParticipant, ecoAction, pointEntry, user } from "@/db/schema";
import { todayInIndia } from "@/lib/dates";
import { canLogDrive, getDrivePhase, getJoinBlock, MAX_ACTION_AGE_DAYS } from "@/lib/drives";
import { hasRole, type Role } from "@/lib/roles";

const joinedCount = sql<number>`(${db
  .select({ total: count() })
  .from(driveParticipant)
  .where(eq(driveParticipant.driveId, drive.id))})`.mapWith(Number);

const hasJoined = (userId: string) =>
  exists(
    db
      .select({ id: driveParticipant.userId })
      .from(driveParticipant)
      .where(and(eq(driveParticipant.driveId, drive.id), eq(driveParticipant.userId, userId))),
  );

const isOnTime = gte(drive.startsAt, sql`now() - make_interval(days => ${MAX_ACTION_AGE_DAYS})`);

async function selectDrives({
  where,
  orderBy,
  viewerId,
  limit = 50,
}: {
  where: SQL | undefined;
  orderBy: SQL;
  viewerId: string;
  limit?: number;
}) {
  const rows = await db
    .select({
      id: drive.id,
      type: drive.type,
      title: drive.title,
      locationName: drive.locationName,
      city: drive.city,
      startsAt: drive.startsAt,
      endsAt: drive.endsAt,
      cancelledAt: drive.cancelledAt,
      capacity: drive.capacity,
      organiserId: drive.organiserId,
      joined: joinedCount,
      isJoined: sql<boolean>`${hasJoined(viewerId)}`,
      actionId: ecoAction.id,
    })
    .from(drive)
    .leftJoin(ecoAction, eq(ecoAction.driveId, drive.id))
    .where(where)
    .orderBy(orderBy)
    .limit(limit);

  return rows.map(({ organiserId, actionId, ...row }) => ({
    ...row,
    phase: getDrivePhase(row),
    isOrganiser: organiserId === viewerId,
    isLogged: actionId !== null,
  }));
}

export type DriveRecord = Awaited<ReturnType<typeof selectDrives>>[number];

export type DriveView = "upcoming" | "mine" | "past";

const isUpcoming = and(isNull(drive.cancelledAt), gt(drive.endsAt, sql`now()`));

export function getDrives(view: DriveView, viewerId: string, city?: string) {
  const isMine = or(eq(drive.organiserId, viewerId), hasJoined(viewerId));
  const where = {
    upcoming: isUpcoming,
    mine: isMine,
    past: and(isNull(drive.cancelledAt), lte(drive.endsAt, sql`now()`)),
  }[view];

  return selectDrives({
    where: and(where, city ? eq(drive.city, city) : undefined),
    orderBy: view === "upcoming" ? asc(drive.startsAt) : desc(drive.startsAt),
    viewerId,
  });
}

export async function getDriveCities(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ city: drive.city })
    .from(drive)
    .where(isUpcoming)
    .orderBy(drive.city);
  return rows.map((row) => row.city);
}

/** Drives this person is part of that are still ahead, or that they still have to log. */
export function getOpenDrives(userId: string) {
  return selectDrives({
    where: or(
      and(
        gt(drive.endsAt, sql`now()`),
        or(
          and(eq(drive.organiserId, userId), isNull(drive.cancelledAt)),
          // People who joined should notice that a drive won't happen.
          hasJoined(userId),
        ),
      ),
      and(
        eq(drive.organiserId, userId),
        isNull(drive.cancelledAt),
        lte(drive.endsAt, sql`now()`),
        isOnTime,
        isNull(ecoAction.id),
      ),
    ),
    orderBy: asc(drive.startsAt),
    viewerId: userId,
    limit: 5,
  });
}

/** One drive. Only its organiser and staff see the names of the people who joined. */
export async function getDriveForViewer(driveId: string, viewer: { id: string; role: Role }) {
  const row = await db.query.drive.findFirst({
    where: eq(drive.id, driveId),
    with: {
      organiser: { columns: { name: true } },
      participants: {
        orderBy: asc(driveParticipant.createdAt),
        with: { user: { columns: { name: true } } },
      },
    },
  });
  if (!row) return null;

  const [action] = await db
    .select({ id: ecoAction.id, status: ecoAction.status, points: pointEntry.points })
    .from(ecoAction)
    .leftJoin(
      pointEntry,
      and(eq(pointEntry.actionId, ecoAction.id), eq(pointEntry.userId, viewer.id)),
    )
    .where(eq(ecoAction.driveId, driveId));

  const { participants, organiser, organiserId, ...details } = row;
  const isOrganiser = organiserId === viewer.id;
  const isStaff = hasRole(viewer.role, "moderator");
  const own = participants.find((participant) => participant.userId === viewer.id);
  const phase = getDrivePhase(row);
  const isLogged = action !== undefined;
  const joined = participants.length;

  return {
    ...details,
    organiserName: organiser.name,
    isOrganiser,
    isStaff,
    isJoined: own !== undefined,
    phase,
    joined,
    joinBlock: getJoinBlock({ phase, isLogged, capacity: row.capacity, joined }),
    names:
      isOrganiser || isStaff
        ? participants.map(({ userId, user }) => ({ id: userId, name: user.name }))
        : null,
    action: action ?? null,
    /** Whether the organiser's list has this person. Unknown until the drive is logged. */
    attended: isLogged && own ? own.attended : null,
    canLog: isOrganiser && canLogDrive({ startsAt: row.startsAt, phase, isLogged }),
    canCancel:
      (isOrganiser || isStaff) && !isLogged && (phase === "upcoming" || phase === "ongoing"),
  };
}

export type DriveDetails = NonNullable<Awaited<ReturnType<typeof getDriveForViewer>>>;

/** A drive its organiser can log now, or null. */
export async function getDriveToLog(driveId: string, organiserId: string) {
  if (!z.uuid().safeParse(driveId).success) return null;

  const [row] = await db
    .select({
      id: drive.id,
      type: drive.type,
      title: drive.title,
      locationName: drive.locationName,
      latitude: drive.latitude,
      longitude: drive.longitude,
      startsAt: drive.startsAt,
    })
    .from(drive)
    .leftJoin(ecoAction, eq(ecoAction.driveId, drive.id))
    .where(
      and(
        eq(drive.id, driveId),
        eq(drive.organiserId, organiserId),
        isNull(drive.cancelledAt),
        lte(drive.startsAt, sql`now()`),
        isNull(ecoAction.id),
      ),
    );
  if (!row) return null;

  const participants = await db
    .select({ id: user.id, name: user.name })
    .from(driveParticipant)
    .innerJoin(user, eq(user.id, driveParticipant.userId))
    .where(eq(driveParticipant.driveId, driveId))
    .orderBy(asc(user.name));

  const { startsAt, ...details } = row;
  return { ...details, date: todayInIndia(startsAt), participants };
}

export type DriveToLog = NonNullable<Awaited<ReturnType<typeof getDriveToLog>>>;
