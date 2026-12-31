import "server-only";
import { and, asc, count, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { auditLog, pointEntry, user } from "@/db/schema";
import { FORMER_MEMBER_ID } from "@/lib/account";

export async function getPlatformTotals() {
  const [[users], [points]] = await Promise.all([
    db.select({ total: count() }).from(user).where(ne(user.id, FORMER_MEMBER_ID)),
    db
      .select({ total: sql<number>`coalesce(sum(${pointEntry.points}), 0)`.mapWith(Number) })
      .from(pointEntry),
  ]);

  return { users: users?.total ?? 0, points: points?.total ?? 0 };
}

export async function searchUsers(search: string, limit = 50) {
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;

  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      city: user.city,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(
      and(
        ne(user.id, FORMER_MEMBER_ID),
        search ? or(ilike(user.name, pattern), ilike(user.email, pattern)) : undefined,
      ),
    )
    .orderBy(asc(user.name))
    .limit(limit);
}

export async function getRecentAuditEntries(limit = 10) {
  const actor = alias(user, "actor");
  const subject = alias(user, "subject");

  return db
    .select({
      id: auditLog.id,
      event: auditLog.event,
      details: auditLog.details,
      createdAt: auditLog.createdAt,
      actorName: actor.name,
      subjectName: subject.name,
    })
    .from(auditLog)
    .leftJoin(actor, eq(actor.id, auditLog.actorId))
    .leftJoin(subject, eq(subject.id, auditLog.subjectId))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);
}

export type AuditEntry = Awaited<ReturnType<typeof getRecentAuditEntries>>[number];
