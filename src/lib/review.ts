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

export type DecisionBlock =
  "already_decided" | "own_action" | "took_part" | "needs_photos" | "same_reviewer";

export const DECISION_BLOCK_MESSAGES: Record<DecisionBlock, string> = {
  already_decided: "This action has already been decided.",
  own_action: "This is your own action, so another moderator has to review it.",
  took_part: "You get points for this drive too, so another moderator has to review it.",
  needs_photos: "The citizen still has to add photos before this can be reviewed.",
  same_reviewer: "You rejected this action, so someone else has to decide the appeal.",
};

/** Why this person can't decide on the action, or null if they can. */
export function getDecisionBlock(input: {
  status: ActionStatus;
  ownerId: string;
  reviewerId: string;
  /** People other than the author who get points if this is approved. */
  attendeeIds: string[];
  rejectedById: string | null;
  needsPhotos: boolean;
}): DecisionBlock | null {
  if (input.status !== "pending" && input.status !== "appealed") return "already_decided";
  if (input.ownerId === input.reviewerId) return "own_action";
  if (input.attendeeIds.includes(input.reviewerId)) return "took_part";
  if (input.needsPhotos) return "needs_photos";
  if (input.status === "appealed" && input.rejectedById === input.reviewerId) {
    return "same_reviewer";
  }
  return null;
}
