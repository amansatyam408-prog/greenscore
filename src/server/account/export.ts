import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  account,
  auditLog,
  certificate,
  drive,
  driveParticipant,
  ecoAction,
  pointEntry,
  reviewDecision,
  reward,
  rewardClaim,
  session,
  user,
} from "@/db/schema";

/** Everything stored about one person, without the names of other people. */
export async function getAccountExport(userId: string) {
  const [
    [profile],
    signInMethods,
    sessions,
    actions,
    points,
    organisedDrives,
    joinedDrives,
    certificates,
    rewards,
    decisionsMade,
    staffChanges,
  ] = await Promise.all([
    db.select().from(user).where(eq(user.id, userId)),
    db
      .select({ method: account.providerId, since: account.createdAt })
      .from(account)
      .where(eq(account.userId, userId)),
    db
      .select({
        startedAt: session.createdAt,
        expiresAt: session.expiresAt,
        ipAddress: session.ipAddress,
        browser: session.userAgent,
      })
      .from(session)
      .where(eq(session.userId, userId)),
    db.query.ecoAction.findMany({
      where: eq(ecoAction.userId, userId),
      columns: { userId: false },
      orderBy: desc(ecoAction.createdAt),
      with: {
        photos: { columns: { actionId: false, storageKey: false, sha256: false } },
        decisions: {
          columns: { outcome: true, reason: true, note: true, isAppeal: true, createdAt: true },
        },
        appeal: { columns: { message: true, createdAt: true } },
      },
    }),
    db
      .select({
        actionId: pointEntry.actionId,
        points: pointEntry.points,
        createdAt: pointEntry.createdAt,
      })
      .from(pointEntry)
      .where(eq(pointEntry.userId, userId)),
    db.query.drive.findMany({
      where: eq(drive.organiserId, userId),
      columns: { organiserId: false },
    }),
    db
      .select({
        driveId: drive.id,
        title: drive.title,
        startsAt: drive.startsAt,
        joinedAt: driveParticipant.createdAt,
        attended: driveParticipant.attended,
      })
      .from(driveParticipant)
      .innerJoin(drive, eq(drive.id, driveParticipant.driveId))
      .where(eq(driveParticipant.userId, userId)),
    db.query.certificate.findMany({
      where: eq(certificate.userId, userId),
      columns: { userId: false },
    }),
    db
      .select({
        title: reward.title,
        code: rewardClaim.code,
        claimedAt: rewardClaim.createdAt,
        usedAt: rewardClaim.usedAt,
      })
      .from(rewardClaim)
      .innerJoin(reward, eq(reward.id, rewardClaim.rewardId))
      .where(eq(rewardClaim.userId, userId)),
    db.query.reviewDecision.findMany({
      where: eq(reviewDecision.reviewerId, userId),
      columns: { reviewerId: false },
    }),
    db.query.auditLog.findMany({
      where: eq(auditLog.actorId, userId),
      columns: { actorId: false },
    }),
  ]);

  return {
    exportedAt: new Date(),
    profile,
    signInMethods,
    sessions,
    actions: actions.map((action) => ({
      ...action,
      photos: action.photos.map((photo) => ({ ...photo, address: `/api/photos/${photo.id}` })),
    })),
    points,
    organisedDrives,
    joinedDrives,
    certificates,
    rewards,
    decisionsMade,
    staffChanges,
  };
}
