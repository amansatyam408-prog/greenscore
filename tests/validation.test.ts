import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, todayInIndia } from "@/lib/dates";
import { createActionSchema, photoMetadataSchema, updateProfileSchema } from "@/lib/validation";

const validInput = {
  type: "community_cleanup",
  description: "Collected litter from the park entrance.",
  locationName: "Eco Park",
  latitude: "25.601",
  longitude: "85.1",
  locationSource: "device",
  locationAccuracy: "18",
  occurredOn: "2026-03-10",
  participants: "4",
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-10T08:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("todayInIndia", () => {
  it("moves to the next day at midnight in India, not in UTC", () => {
    expect(todayInIndia(new Date("2026-03-10T18:29:00Z"))).toBe("2026-03-10");
    expect(todayInIndia(new Date("2026-03-10T18:31:00Z"))).toBe("2026-03-11");
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("createActionSchema", () => {
  const isValid = (changes: Partial<Record<keyof typeof validInput, string>>) =>
    createActionSchema.safeParse({ ...validInput, ...changes }).success;

  it("accepts a valid action and converts the participant count", () => {
    expect(createActionSchema.parse(validInput).participants).toBe(4);
  });

  it("limits the date to the last 30 days", () => {
    expect(isValid({ occurredOn: "2026-02-08" })).toBe(true);
    expect(isValid({ occurredOn: "2026-02-07" })).toBe(false);
    expect(isValid({ occurredOn: "2026-03-11" })).toBe(false);
  });

  it.each(["0", "-1", "1.5", "501", "", "many"])("rejects %j participants", (participants) => {
    expect(isValid({ participants })).toBe(false);
  });

  it("rejects unknown types and blank text", () => {
    expect(isValid({ type: "mining" })).toBe(false);
    expect(isValid({ description: " ".repeat(40) })).toBe(false);
  });

  it("requires a real position on the map", () => {
    expect(isValid({ latitude: "" })).toBe(false);
    expect(isValid({ latitude: "91" })).toBe(false);
    expect(isValid({ longitude: "-181" })).toBe(false);
    expect(isValid({ longitude: "NaN" })).toBe(false);
  });

  it("treats an unknown location source as a hand-placed pin", () => {
    const parsed = createActionSchema.parse({ ...validInput, locationSource: "verified" });
    expect(parsed.locationSource).toBe("map");
  });

  it("ignores fields the user isn't allowed to set", () => {
    const parsed = createActionSchema.parse({ ...validInput, status: "approved", points: 9999 });
    expect(parsed).not.toHaveProperty("status");
    expect(parsed).not.toHaveProperty("points");
  });
});

describe("photoMetadataSchema", () => {
  it("drops metadata it can't read, without rejecting the photo", () => {
    const empty = { takenAt: "", latitude: "", longitude: "" };
    expect(photoMetadataSchema.parse(empty)).toEqual({ takenAt: undefined });
    expect(photoMetadataSchema.parse({ ...empty, takenAt: "yesterday" }).takenAt).toBeUndefined();
    expect(photoMetadataSchema.parse({ ...empty, latitude: "25.6" })).not.toHaveProperty(
      "latitude",
    );
  });

  it("keeps a full position", () => {
    expect(
      photoMetadataSchema.parse({ takenAt: "", latitude: "25.6", longitude: "85.1" }),
    ).toMatchObject({ latitude: 25.6, longitude: 85.1 });
  });
});

describe("updateProfileSchema", () => {
  it("treats a missing checkbox as private", () => {
    expect(
      updateProfileSchema.parse({ name: "Asha", city: "", isPublic: undefined }).isPublic,
    ).toBe(false);
    expect(updateProfileSchema.parse({ name: "Asha", city: "", isPublic: "on" }).isPublic).toBe(
      true,
    );
  });
});
