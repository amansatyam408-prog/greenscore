import { addDays, formatDate, todayInIndia } from "./dates";
import type { PhotoKind } from "./evidence";
import { distanceBetween, formatDistance, type Coordinates } from "./geo";

export const ACTION_STATUSES = ["pending", "approved", "rejected", "appealed"] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const DECISION_OUTCOMES = ["approved", "rejected"] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

export const REJECTION_REASONS = [
  "photos_unclear",
  "photos_mismatch",
  "wrong_details",
  "not_eligible",
  "duplicate",
  "other",
] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number];

export const REJECTION_REASON_LABELS: Record<RejectionReason, string> = {
  photos_unclear: "The photos don't show the work clearly",
  photos_mismatch: "The before and after photos don't match",
  wrong_details: "The place, date or number of people looks wrong",
  not_eligible: "This doesn't count as the chosen action",
  duplicate: "This work was already logged",
  other: "Another reason",
};

/** The reason as a sentence. "Other" says nothing by itself, so its note stands alone. */
export function describeReason(reason: RejectionReason | null): string {
  return reason && reason !== "other" ? `${REJECTION_REASON_LABELS[reason]}.` : "";
}

export const APPEAL_WINDOW_DAYS = 14;

export function getAppealDeadline(decidedAt: Date): Date {
  return new Date(decidedAt.getTime() + APPEAL_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

/** A rejection can be appealed once. The answer to an appeal is final. */
export function canAppeal(
  action: { status: ActionStatus; hasAppeal: boolean; decidedAt: Date | undefined },
  now = new Date(),
): boolean {
  return (
    action.status === "rejected" &&
    !action.hasAppeal &&
    action.decidedAt !== undefined &&
    now <= getAppealDeadline(action.decidedAt)
  );
}

export type DecisionBlock = "already_decided" | "own_action" | "needs_photos" | "same_reviewer";

export const DECISION_BLOCK_MESSAGES: Record<DecisionBlock, string> = {
  already_decided: "This action has already been decided.",
  own_action: "This is your own action, so another moderator has to review it.",
  needs_photos: "The citizen still has to add photos before this can be reviewed.",
  same_reviewer: "You rejected this action, so someone else has to decide the appeal.",
};

/** Why this person can't decide on the action, or null if they can. */
export function getDecisionBlock(input: {
  status: ActionStatus;
  ownerId: string;
  reviewerId: string;
  rejectedById: string | null;
  needsPhotos: boolean;
}): DecisionBlock | null {
  if (input.status !== "pending" && input.status !== "appealed") return "already_decided";
  if (input.ownerId === input.reviewerId) return "own_action";
  if (input.needsPhotos) return "needs_photos";
  if (input.status === "appealed" && input.rejectedById === input.reviewerId) {
    return "same_reviewer";
  }
  return null;
}

const FAR_FROM_PIN_METRES = 500;

type PhotoFacts = { kind: PhotoKind; takenAt: Date | null; position: Coordinates | null };

/**
 * Differences between the claim and the photos' own metadata. Metadata can be wrong for honest
 * reasons, so these are prompts for a moderator to look closer and never reject anything.
 */
export function getReviewFlags(action: {
  occurredOn: string;
  position: Coordinates | null;
  photos: PhotoFacts[];
}): string[] {
  const flags: string[] = [];

  for (const { kind, takenAt, position } of action.photos) {
    if (takenAt) {
      const takenOn = todayInIndia(takenAt);
      // Work can start the evening before, so one day either side is normal.
      if (takenOn < addDays(action.occurredOn, -1) || takenOn > addDays(action.occurredOn, 1)) {
        flags.push(
          `The ${kind} photo was taken on ${formatDate(takenOn)}, but the action is dated ${formatDate(action.occurredOn)}.`,
        );
      }
    }
    if (position && action.position) {
      const distance = distanceBetween(position, action.position);
      if (distance > FAR_FROM_PIN_METRES) {
        flags.push(`The ${kind} photo was taken ${formatDistance(distance)} from the pin.`);
      }
    }
  }

  const before = action.photos.find((photo) => photo.kind === "before")?.takenAt;
  const after = action.photos.find((photo) => photo.kind === "after")?.takenAt;
  if (before && after && after < before) {
    flags.push("The after photo is older than the before photo.");
  }

  return flags;
}
