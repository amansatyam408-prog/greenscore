import { describe, expect, it } from "vitest";
import type { ActionType } from "@/lib/action-types";
import { getReviewFlags, getRisk, type ReviewEvidence } from "@/lib/review-flags";

const pin = { latitude: 25.6, longitude: 85.1 };
const goodScores: Record<ActionType, number> = {
  community_cleanup: 0.9,
  tree_planting: 0.01,
  waste_segregation: 0.05,
  water_conservation: 0.02,
  awareness_drive: 0.01,
};
const before = {
  kind: "before" as const,
  takenAt: new Date("2026-12-20T05:00:00Z"),
  position: pin,
  typeScores: goodScores,
};
const after = { ...before, kind: "after" as const, takenAt: new Date("2026-12-20T08:00:00Z") };
const evidence: ReviewEvidence = {
  type: "community_cleanup",
  occurredOn: "2026-12-20",
  position: pin,
  photos: [before, after],
  pair: { placeMatch: 0.9, isSamePhoto: false },
  copies: [],
  sameDay: [],
};
const messages = (changes: Partial<ReviewEvidence>) =>
  getReviewFlags({ ...evidence, ...changes }).map((flag) => flag.message);

describe("getReviewFlags", () => {
  it("stays quiet when everything fits, or nothing is known", () => {
    expect(messages({})).toEqual([]);
    const bare = evidence.photos.map((photo) => ({
      ...photo,
      takenAt: null,
      position: null,
      typeScores: null,
    }));
    expect(messages({ photos: bare, pair: null })).toEqual([]);
  });

  it("compares dates in Indian time", () => {
    // 19:00 UTC on 20 Dec is already 21 Dec in India, which is within one day.
    const late = { ...after, takenAt: new Date("2026-12-20T19:00:00Z") };
    expect(messages({ photos: [before, late] })).toEqual([]);
  });

  it("points out old photos, distant photos and a reversed order", () => {
    const old = { ...after, takenAt: new Date("2026-11-02T05:00:00Z") };
    const distant = { ...before, position: { latitude: 25.7, longitude: 85.1 } };
    expect(messages({ photos: [distant, old] })).toEqual([
      "The before photo was taken 11 km from the pin.",
      "The after photo was taken on 2 Nov 2026, but the action is dated 20 Dec 2026.",
      "The after photo is older than the before photo.",
    ]);
  });

  it("doubts the action type only when neither photo fits it", () => {
    expect(messages({ type: "tree_planting" })).toEqual([
      "Nothing in the photos looks like tree planting.",
    ]);
    const planted = { ...after, typeScores: { ...goodScores, tree_planting: 0.4 } };
    expect(messages({ type: "tree_planting", photos: [before, planted] })).toEqual([]);
    const unchecked = { ...after, typeScores: null };
    expect(messages({ type: "tree_planting", photos: [before, unchecked] })).toEqual([]);
  });

  it("compares the places, unless it is one photo used twice", () => {
    expect(messages({ pair: { placeMatch: 0.2, isSamePhoto: false } })).toEqual([
      "The before and after photos may show different places.",
    ]);
    expect(messages({ pair: { placeMatch: 9, isSamePhoto: true } })).toEqual([
      "The before and after photos look like the same photo.",
    ]);
  });
});

describe("copied photos", () => {
  it("names each other action once, earlier ones first", () => {
    const copies = [
      { kind: "after" as const, actionId: "later", isEarlier: false },
      { kind: "before" as const, actionId: "original", isEarlier: true },
      { kind: "after" as const, actionId: "original", isEarlier: true },
    ];
    expect(messages({ copies })).toEqual([
      "The before and after photos look almost the same as those in an action logged earlier.",
      "The after photo looks almost the same as one in an action logged later.",
    ]);
  });
});

describe("getRisk", () => {
  const riskOf = (changes: Partial<ReviewEvidence>) =>
    getRisk(getReviewFlags({ ...evidence, ...changes }));
  const copy = { kind: "after" as const, actionId: "other" };

  it("is high for a photo copied from an earlier action", () => {
    expect(riskOf({ copies: [{ ...copy, isEarlier: true }] }).level).toBe("high");
  });

  it("isn't high for someone who was copied, even many times", () => {
    const copies = ["a", "b", "c", "d"].map((actionId) => ({
      ...copy,
      actionId,
      isEarlier: false,
    }));
    expect(riskOf({ copies })).toEqual({ score: 15, level: "medium" });
  });

  it("raises the risk when a drive's list would pay someone twice", () => {
    const sameDay = [{ actionId: "other", isAuthor: false }];
    expect(riskOf({ sameDay }).level).toBe("medium");
  });

  it("needs several weak signs to be high, and stops at 100", () => {
    expect(riskOf({})).toEqual({ score: 0, level: "low" });
    expect(riskOf({ type: "tree_planting" }).level).toBe("medium");
    const old = { ...after, takenAt: new Date("2026-11-02T05:00:00Z") };
    expect(riskOf({ type: "tree_planting", photos: [before, old] }).level).toBe("high");
    const copies = ["a", "b", "c"].map((actionId) => ({ ...copy, actionId, isEarlier: true }));
    expect(riskOf({ copies }).score).toBe(100);
  });
});
