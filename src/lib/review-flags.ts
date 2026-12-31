import { ACTION_TYPE_DETAILS, type ActionType } from "./action-types";
import { addDays, formatDate, todayInIndia } from "./dates";
import type { PhotoKind } from "./evidence";
import { distanceBetween, formatDistance, type Coordinates } from "./geo";
import { couldShowType, isSamePlace } from "./photo-checks";

const FAR_FROM_PIN_METRES = 500;
const MAX_COPY_FLAGS = 5;

/**
 * How much each finding adds to the risk score. A copied photo is strong evidence. The others
 * have honest explanations, so it takes several of them to reach a high score.
 */
const WEIGHTS = {
  copiedFromEarlier: 50,
  copiedLater: 15,
  beforeIsAfter: 30,
  countedTwice: 25,
  wrongDate: 20,
  wrongPosition: 20,
  wrongOrder: 20,
  differentPlaces: 15,
  unlikelyType: 15,
};

export type ReviewFlag = { message: string; weight: number; relatedActionId?: string };

export type ReviewEvidence = {
  type: ActionType;
  occurredOn: string;
  position: Coordinates | null;
  photos: {
    kind: PhotoKind;
    takenAt: Date | null;
    position: Coordinates | null;
    /** Null until the automated checks have run. */
    typeScores: Record<ActionType, number> | null;
  }[];
  pair: { placeMatch: number; isSamePhoto: boolean } | null;
  copies: { kind: PhotoKind; actionId: string; isEarlier: boolean }[];
  /**
   * The same kind of action on the same day that would pay one person twice, because a drive's
   * list already includes them. `isAuthor` is true when that person wrote this action.
   */
  sameDay: { actionId: string; isAuthor: boolean }[];
};

function getMetadataFlags({ occurredOn, position: pin, photos }: ReviewEvidence): ReviewFlag[] {
  const flags: ReviewFlag[] = [];

  for (const { kind, takenAt, position } of photos) {
    if (takenAt) {
      const takenOn = todayInIndia(takenAt);
      // Work can start the evening before, so one day either side is normal.
      if (takenOn < addDays(occurredOn, -1) || takenOn > addDays(occurredOn, 1)) {
        flags.push({
          message: `The ${kind} photo was taken on ${formatDate(takenOn)}, but the action is dated ${formatDate(occurredOn)}.`,
          weight: WEIGHTS.wrongDate,
        });
      }
    }
    if (position && pin) {
      const distance = distanceBetween(position, pin);
      if (distance > FAR_FROM_PIN_METRES) {
        flags.push({
          message: `The ${kind} photo was taken ${formatDistance(distance)} from the pin.`,
          weight: WEIGHTS.wrongPosition,
        });
      }
    }
  }

  const before = photos.find((photo) => photo.kind === "before")?.takenAt;
  const after = photos.find((photo) => photo.kind === "after")?.takenAt;
  if (before && after && after < before) {
    flags.push({
      message: "The after photo is older than the before photo.",
      weight: WEIGHTS.wrongOrder,
    });
  }
  return flags;
}

/** One flag for each other action, however many photos it shares with this one. */
function getCopyFlags(copies: ReviewEvidence["copies"]): ReviewFlag[] {
  const flags: ReviewFlag[] = [];
  for (const isEarlier of [true, false]) {
    const matches = copies.filter((copy) => copy.isEarlier === isEarlier);
    for (const actionId of new Set(matches.map((copy) => copy.actionId))) {
      const kinds = matches.filter((copy) => copy.actionId === actionId).map((copy) => copy.kind);
      const photos =
        new Set(kinds).size > 1
          ? "The before and after photos look almost the same as those"
          : `The ${kinds[0]} photo looks almost the same as one`;
      // Being copied often says nothing more about the original author, so it counts once.
      const isRepeated = !isEarlier && flags.some((flag) => flag.weight === WEIGHTS.copiedLater);

      flags.push({
        message: `${photos} in an action logged ${isEarlier ? "earlier" : "later"}.`,
        weight: isEarlier ? WEIGHTS.copiedFromEarlier : isRepeated ? 0 : WEIGHTS.copiedLater,
        relatedActionId: actionId,
      });
    }
  }
  return flags.slice(0, MAX_COPY_FLAGS);
}

function getContentFlags({ type, photos, pair, copies }: ReviewEvidence): ReviewFlag[] {
  const flags = getCopyFlags(copies);

  if (pair?.isSamePhoto) {
    flags.push({
      message: "The before and after photos look like the same photo.",
      weight: WEIGHTS.beforeIsAfter,
    });
  } else if (pair && !isSamePlace(pair.placeMatch)) {
    flags.push({
      message: "The before and after photos may show different places.",
      weight: WEIGHTS.differentPlaces,
    });
  }

  const typeScores = photos.flatMap((photo) => photo.typeScores ?? []);
  const isComplete = typeScores.length === photos.length;
  if (isComplete && !couldShowType(type, typeScores)) {
    flags.push({
      message: `Nothing in the photos looks like ${ACTION_TYPE_DETAILS[type].label.toLowerCase()}.`,
      weight: WEIGHTS.unlikelyType,
    });
  }
  return flags;
}

function getSameDayFlags({ sameDay }: ReviewEvidence): ReviewFlag[] {
  return sameDay.map(({ actionId, isAuthor }) => ({
    message: isAuthor
      ? "The author is also on the list of a drive with this kind of work that day."
      : "Someone on this drive's list also logged this kind of work themselves that day.",
    weight: WEIGHTS.countedTwice,
    relatedActionId: actionId,
  }));
}

/**
 * Reasons for a moderator to look closer, most serious first. Metadata and the model can both be
 * wrong about honest work, so a flag never rejects anything and citizens don't see it.
 */
export function getReviewFlags(evidence: ReviewEvidence): ReviewFlag[] {
  return [
    ...getContentFlags(evidence),
    ...getSameDayFlags(evidence),
    ...getMetadataFlags(evidence),
  ].sort((a, b) => b.weight - a.weight);
}

export type Risk = { score: number; level: "low" | "medium" | "high" };

const HIGH_RISK_SCORE = 50;

export function getRisk(flags: ReviewFlag[]): Risk {
  const score = Math.min(
    100,
    flags.reduce((total, flag) => total + flag.weight, 0),
  );
  return { score, level: score >= HIGH_RISK_SCORE ? "high" : score > 0 ? "medium" : "low" };
}
