import { describe, expect, it } from "vitest";
import { canAppeal, getDecisionBlock } from "@/lib/review";
import { decisionSchema } from "@/lib/validation";

const pending = {
  status: "pending",
  ownerId: "citizen",
  reviewerId: "moderator",
  attendeeIds: [] as string[],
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

  it("stops people from deciding on a drive that would give them points", () => {
    expect(getDecisionBlock({ ...pending, attendeeIds: ["other", "moderator"] })).toBe("took_part");
    expect(getDecisionBlock({ ...pending, attendeeIds: ["other"] })).toBeNull();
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
