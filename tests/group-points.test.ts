import { describe, expect, it } from "vitest";
import { groupNearby } from "@/lib/group-points";

describe("groupNearby", () => {
  const group = (xs: number[]) => groupNearby(xs, (x) => ({ x, y: 0 }), 40);

  it("joins points that overlap and keeps the others apart", () => {
    expect(group([0, 10, 100, 39, 130])).toEqual([
      [0, 10, 39],
      [100, 130],
    ]);
  });

  it("doesn't chain a long row of points into one group", () => {
    expect(group([0, 30, 60, 90])).toEqual([
      [0, 30],
      [60, 90],
    ]);
  });
});
