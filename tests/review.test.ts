import { describe, expect, it } from "vitest";
import { canAppeal, getDecisionBlock, getReviewFlags } from "@/lib/review";
import { decisionSchema } from "@/lib/validation";

const pending = {
  status: "pending",
  ownerId: "citizen",
  reviewerId: "moderator",
  rejectedById: null,
  needsPhotos: false,
} as const;

describe("getDecisionBlock", () => {
  it("lets a moderator decide on someone else's action", () => {
    expect(getDecisionBlock(pending)).toBeNull();
  });

  it("stops people from deciding on their own action", () => {
    expect(getDecisionBlock({ ...pending, ownerId: "moderator" })).toBe("own_action");
  });

  it("needs photos first", () => {
    expect(getDecisionBlock({ ...pending, needsPhotos: true })).toBe("needs_photos");
  });

  it.each(["approved", "rejected"] as const)("doesn't reopen %s actions", (status) => {
    expect(getDecisionBlock({ ...pending, status })).toBe("already_decided");
  });

  it("gives an appeal to someone other than the first reviewer", () => {
    const appealed = { ...pending, status: "appealed", rejectedById: "moderator" } as const;
    expect(getDecisionBlock(appealed)).toBe("same_reviewer");
    expect(getDecisionBlock({ ...appealed, reviewerId: "admin" })).toBeNull();
  });
});

describe("canAppeal", () => {
  const rejected = {
    status: "rejected",
    hasAppeal: false,
    decidedAt: new Date("2026-12-01T10:00:00Z"),
  } as const;

  it("allows one appeal within 14 days", () => {
    expect(canAppeal(rejected, new Date("2026-12-15T10:00:00Z"))).toBe(true);
    expect(canAppeal(rejected, new Date("2026-12-15T10:00:01Z"))).toBe(false);
  });

  it("refuses a second appeal and actions that weren't rejected", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    expect(canAppeal({ ...rejected, hasAppeal: true }, now)).toBe(false);
    expect(canAppeal({ ...rejected, status: "approved" }, now)).toBe(false);
    expect(canAppeal({ ...rejected, status: "appealed" }, now)).toBe(false);
  });
});

describe("getReviewFlags", () => {
  const pin = { latitude: 25.6, longitude: 85.1 };
  const photo = { takenAt: new Date("2026-12-20T05:00:00Z"), position: pin };
  const action = {
    occurredOn: "2026-12-20",
    position: pin,
    photos: [
      { ...photo, kind: "before" as const },
      { ...photo, kind: "after" as const, takenAt: new Date("2026-12-20T08:00:00Z") },
    ],
  };
  const [before, after] = action.photos as [
    (typeof action.photos)[number],
    (typeof action.photos)[number],
  ];

  it("stays quiet when the photos match the claim, or carry no metadata", () => {
    expect(getReviewFlags(action)).toEqual([]);
    const bare = action.photos.map((item) => ({ ...item, takenAt: null, position: null }));
    expect(getReviewFlags({ ...action, photos: bare })).toEqual([]);
  });

  it("compares dates in Indian time", () => {
    // 19:00 UTC on 20 Dec is already 21 Dec in India, which is within one day.
    const late = { ...after, takenAt: new Date("2026-12-20T19:00:00Z") };
    expect(getReviewFlags({ ...action, photos: [before, late] })).toEqual([]);
  });

  it("points out old photos, distant photos and a reversed order", () => {
    const old = { ...after, takenAt: new Date("2026-11-02T05:00:00Z") };
    const distant = { ...before, position: { latitude: 25.7, longitude: 85.1 } };
    expect(getReviewFlags({ ...action, photos: [distant, old] })).toEqual([
      "The before photo was taken 11 km from the pin.",
      "The after photo was taken on 2 Nov 2026, but the action is dated 20 Dec 2026.",
      "The after photo is older than the before photo.",
    ]);
  });
});

describe("decisionSchema", () => {
  const base = { actionId: "7f1c1f0e-3f0b-4f6e-9a55-0d8a6d1a2b3c", photoIds: "a,b", note: "" };

  it("approves without a note, but never rejects without a reason and explanation", () => {
    expect(decisionSchema.safeParse({ ...base, outcome: "approved" }).success).toBe(true);
    expect(decisionSchema.safeParse({ ...base, outcome: "rejected" }).success).toBe(false);
    expect(
      decisionSchema.safeParse({
        ...base,
        outcome: "rejected",
        reason: "duplicate",
        note: "You logged this on Monday.",
      }).success,
    ).toBe(true);
  });

  it("refuses anything other than the two outcomes", () => {
    expect(decisionSchema.safeParse({ ...base, outcome: "pending" }).success).toBe(false);
  });
});
