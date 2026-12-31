import "server-only";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { certificate, ecoAction, pointEntry, reward, rewardClaim, user } from "@/db/schema";

const certificateColumns = {
  id: certificate.id,
  code: certificate.code,
  holderName: certificate.holderName,
  tier: certificate.tier,
  points: certificate.points,
  actionCount: certificate.actionCount,
  createdAt: certificate.createdAt,
  action: {
    type: ecoAction.type,
    locationName: ecoAction.locationName,
    occurredOn: ecoAction.occurredOn,
    participants: ecoAction.participants,
  },
};

const selectCertificates = (where: SQL | undefined) =>
  db
    .select(certificateColumns)
    .from(certificate)
    .leftJoin(ecoAction, eq(ecoAction.id, certificate.actionId))
    .where(where)
    .orderBy(desc(certificate.createdAt));

export type CertificateRecord = Awaited<ReturnType<typeof selectCertificates>>[number];

export const getCertificates = (userId: string) =>
  selectCertificates(eq(certificate.userId, userId));

export async function getCertificate(id: string, userId: string) {
  const [row] = await selectCertificates(
    and(eq(certificate.id, id), eq(certificate.userId, userId)),
  );
  return row ?? null;
}

/** Approved work that earned this person points and has no certificate yet. */
export function getActionsWithoutCertificate(userId: string) {
  return db
    .select({
      id: ecoAction.id,
      type: ecoAction.type,
      locationName: ecoAction.locationName,
      occurredOn: ecoAction.occurredOn,
      points: pointEntry.points,
    })
    .from(pointEntry)
    .innerJoin(ecoAction, eq(ecoAction.id, pointEntry.actionId))
    .leftJoin(
      certificate,
      and(eq(certificate.actionId, ecoAction.id), eq(certificate.userId, userId)),
    )
    .where(and(eq(pointEntry.userId, userId), isNull(certificate.id)))
    .orderBy(desc(ecoAction.occurredOn));
}

/** What a code stands for. Anyone who has the code may see this. */
export async function findByCode(code: string) {
  const [found] = await selectCertificates(eq(certificate.code, code));
  if (found) return { kind: "certificate" as const, certificate: found };

  const [claim] = await db
    .select({
      code: rewardClaim.code,
      usedAt: rewardClaim.usedAt,
      createdAt: rewardClaim.createdAt,
      holderName: user.name,
      title: reward.title,
      description: reward.description,
      partner: reward.partner,
      isSample: reward.isSample,
    })
    .from(rewardClaim)
    .innerJoin(reward, eq(reward.id, rewardClaim.rewardId))
    .innerJoin(user, eq(user.id, rewardClaim.userId))
    .where(eq(rewardClaim.code, code));
  return claim ? { kind: "reward" as const, claim } : null;
}
