import "server-only";
import { and, asc, count, desc, eq, exists, gte, inArray, isNull, not, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  appeal,
  driveParticipant,
  ecoAction,
  evidencePhoto,
  reviewDecision,
  user,
} from "@/db/schema";
import { ACTION_TYPES } from "@/lib/action-types";
import { getRequiredPhotos } from "@/lib/evidence";
import { APPEAL_WINDOW_DAYS, getAppealDeadline } from "@/lib/review";
import { selectActions } from "./actions";
import { getAssessments } from "./assessments";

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
)!;

export type QueueView = "new" | "appeals";

/** What this reviewer can decide, oldest first so nobody waits longer than those behind them. */
export async function getReviewQueue(view: QueueView, reviewerId: string, limit = 100) {
  const isOwn = or(
    eq(ecoAction.userId, reviewerId),
    exists(
      db
        .select({ id: driveParticipant.userId })
        .from(driveParticipant)
        .where(
          and(
            eq(driveParticipant.driveId, ecoAction.driveId),
            eq(driveParticipant.userId, reviewerId),
            eq(driveParticipant.attended, true),
          ),
        ),
    ),
  )!;
  const rejectedByReviewer = exists(
    db
      .select({ id: reviewDecision.id })
      .from(reviewDecision)
      .where(
        and(eq(reviewDecision.actionId, ecoAction.id), eq(reviewDecision.reviewerId, reviewerId)),
      ),
  );

  const isPending = eq(ecoAction.status, "pending");
  const isNew = and(isPending, hasPhotosForReview);
  const isAppealed = eq(ecoAction.status, "appealed");
  const openNew = and(isNew, not(isOwn));
  const openAppeals = and(isAppealed, not(isOwn), not(rejectedByReviewer));

  const appealedAt = db
    .select({ at: appeal.createdAt })
    .from(appeal)
    .where(eq(appeal.actionId, ecoAction.id));

  const [actions, newCount, appealCount, incompleteCount, heldBackCount] = await Promise.all([
    selectActions({
      where: view === "new" ? openNew : openAppeals,
      orderBy: [view === "new" ? asc(ecoAction.createdAt) : sql`(${appealedAt}) asc`],
      limit,
    }),
    db.$count(ecoAction, openNew),
    db.$count(ecoAction, openAppeals),
    db.$count(ecoAction, and(isPending, not(hasPhotosForReview))),
    db.$count(
      ecoAction,
      view === "new" ? and(isNew, isOwn) : and(isAppealed, or(isOwn, rejectedByReviewer)),
    ),
  ]);

  const assessments = await getAssessments(actions.map((action) => action.id));
  return {
    actions: actions.map((action) => ({ ...action, assessment: assessments.get(action.id)! })),
    newCount,
    appealCount,
    incompleteCount,
    heldBackCount,
  };
}

/** Rejected actions their author can still appeal. */
export async function getAppealableActions(userId: string) {
  const rows = await db
    .select({
      id: ecoAction.id,
      locationName: ecoAction.locationName,
      decidedAt: reviewDecision.createdAt,
    })
    .from(ecoAction)
    .innerJoin(
      reviewDecision,
      and(eq(reviewDecision.actionId, ecoAction.id), eq(reviewDecision.isAppeal, false)),
    )
    .leftJoin(appeal, eq(appeal.actionId, ecoAction.id))
    .where(
      and(
        eq(ecoAction.userId, userId),
        eq(ecoAction.status, "rejected"),
        isNull(appeal.id),
        gte(reviewDecision.createdAt, sql`now() - make_interval(days => ${APPEAL_WINDOW_DAYS})`),
      ),
    )
    .orderBy(asc(reviewDecision.createdAt));

  return rows.map(({ decidedAt, ...row }) => ({ ...row, deadline: getAppealDeadline(decidedAt) }));
}

export type DecisionFilter = "approved" | "rejected" | "appeals";

const PAGE_SIZE = 30;

export async function getDecisionLog({
  filter,
  page = 1,
  pageSize = PAGE_SIZE,
}: { filter?: DecisionFilter; page?: number; pageSize?: number } = {}) {
  const reviewer = alias(user, "reviewer");
  const author = alias(user, "author");

  const rows = await db
    .select({
      id: reviewDecision.id,
      outcome: reviewDecision.outcome,
      reason: reviewDecision.reason,
      note: reviewDecision.note,
      isAppeal: reviewDecision.isAppeal,
      createdAt: reviewDecision.createdAt,
      reviewerName: reviewer.name,
      actionId: ecoAction.id,
      actionType: ecoAction.type,
      locationName: ecoAction.locationName,
      authorName: author.name,
    })
    .from(reviewDecision)
    .innerJoin(ecoAction, eq(ecoAction.id, reviewDecision.actionId))
    .innerJoin(author, eq(author.id, ecoAction.userId))
    .leftJoin(reviewer, eq(reviewer.id, reviewDecision.reviewerId))
    .where(
      filter === "appeals"
        ? eq(reviewDecision.isAppeal, true)
        : filter && eq(reviewDecision.outcome, filter),
    )
    .orderBy(desc(reviewDecision.createdAt), desc(reviewDecision.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return { decisions: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export type DecisionLogEntry = Awaited<ReturnType<typeof getDecisionLog>>["decisions"][number];
