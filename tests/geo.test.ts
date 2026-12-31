import { describe, expect, it } from "vitest";
import { approximate, distanceBetween, formatDistance } from "@/lib/geo";

const patna = { latitude: 25.5941, longitude: 85.1376 };

describe("distanceBetween", () => {
  it("matches the known distance between Patna and Delhi", () => {
    const delhi = { latitude: 28.6139, longitude: 77.209 };
    expect(distanceBetween(patna, delhi) / 1000).toBeCloseTo(852, -1);
  });

  it("is zero for the same point and works across the date line", () => {
    expect(distanceBetween(patna, patna)).toBe(0);
    const west = { latitude: 0, longitude: 179.999 };
    const east = { latitude: 0, longitude: -179.999 };
    expect(distanceBetween(west, east)).toBeLessThan(250);
  });
});

describe("formatDistance", () => {
  it.each([
    [0, "0 m"],
    [42.4, "42 m"],
    [999.6, "1.0 km"],
    [1500, "1.5 km"],
    [25_300, "25 km"],
  ])("formats %d metres as %s", (metres, expected) => {
    expect(formatDistance(metres)).toBe(expected);
  });
});

describe("approximate", () => {
  it("moves the point, but by less than 100 metres", () => {
    const exact = { latitude: 25.59441, longitude: 85.13744 };
    const offset = distanceBetween(exact, approximate(exact));
    expect(offset).toBeGreaterThan(10);
    expect(offset).toBeLessThan(100);
  });
});
