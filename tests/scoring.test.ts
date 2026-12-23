import { describe, expect, it } from "vitest";
import { calculatePoints, getTierProgress } from "@/lib/scoring";

describe("calculatePoints", () => {
  it("gives one person the base points only", () => {
    expect(calculatePoints({ type: "community_cleanup", participants: 1 })).toEqual({
      base: 50,
      groupBonus: 0,
      total: 50,
    });
  });

  it("adds a 15% bonus from two people, rounded to a whole point", () => {
    expect(calculatePoints({ type: "tree_planting", participants: 2 }).total).toBe(69);
    expect(calculatePoints({ type: "community_cleanup", participants: 2 }).groupBonus).toBe(8);
  });

  it("doesn't grow with group size, so inflating the headcount earns nothing", () => {
    const small = calculatePoints({ type: "waste_segregation", participants: 2 });
    const large = calculatePoints({ type: "waste_segregation", participants: 500 });
    expect(large).toEqual(small);
  });
});

describe("getTierProgress", () => {
  it.each([
    [0, "silver", 500],
    [499, "silver", 1],
    [500, "gold", 1500],
    [1999, "gold", 1],
    [2000, "diamond", 0],
    [9000, "diamond", 0],
  ])("puts %i points in %s", (points, tier, pointsToNext) => {
    const result = getTierProgress(points);
    expect(result.current.id).toBe(tier);
    expect(result.pointsToNext).toBe(pointsToNext);
  });

  it("measures progress inside the current tier", () => {
    expect(getTierProgress(250).progress).toBe(0.5);
    expect(getTierProgress(1250).progress).toBe(0.5);
    expect(getTierProgress(5000).progress).toBe(1);
  });
});
