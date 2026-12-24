import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import {
  APPEARANCE_BITS,
  comparePlaces,
  couldShowType,
  isSamePhoto,
  isSamePlace,
  isUnchanged,
  LAYOUT_BITS,
  type PhotoAnalysis,
} from "@/lib/photo-checks";
import { analysePhoto } from "@/server/checks/model";
import { processImage } from "@/server/evidence/images";
import { readSamplePhoto } from "../scripts/sample-photo";

/** Runs the real model, so a broken model file or runtime fails here and not after deployment. */
const analyse = async (...photo: Parameters<typeof readSamplePhoto>) =>
  analysePhoto((await processImage(await readSamplePhoto(...photo))).thumbnail);

let lakeBefore: PhotoAnalysis;
let lakeAfter: PhotoAnalysis;
let campusBefore: PhotoAnalysis;
let campusAfter: PhotoAnalysis;

beforeAll(async () => {
  lakeBefore = await analyse("lake", "before");
  lakeAfter = await analyse("lake", "after");
  campusBefore = await analyse("campus", "before");
  campusAfter = await analyse("campus", "after");
});

describe("photo checks", () => {
  it("returns fingerprints that fit their database columns", () => {
    expect(lakeBefore.appearance).toMatch(new RegExp(`^[01]{${APPEARANCE_BITS}}$`));
    expect(lakeBefore.layout).toMatch(new RegExp(`^[01]{${LAYOUT_BITS}}$`));
  });

  it("recognises a mirrored, cropped and compressed copy", async () => {
    expect(isSamePhoto(lakeBefore, await analyse("lake", "before", true))).toBe(true);
  });

  it("tells different photos apart", () => {
    expect(isSamePhoto(lakeBefore, campusBefore)).toBe(false);
    expect(isSamePhoto(lakeAfter, campusAfter)).toBe(false);
  });

  it("accepts before and after photos taken from one spot, but not one photo twice", async () => {
    expect(isUnchanged(lakeBefore.cells, lakeAfter.cells)).toBe(false);
    expect(isUnchanged(campusBefore.cells, campusAfter.cells)).toBe(false);

    const photo = await readSamplePhoto("lake", "before");
    const copy = await sharp(photo).resize(700).modulate({ brightness: 1.15 }).jpeg().toBuffer();
    const { cells } = await analysePhoto((await processImage(copy)).thumbnail);
    expect(isUnchanged(lakeBefore.cells, cells)).toBe(true);
  });

  it("matches a place with itself and not with another place", () => {
    expect(isSamePlace(comparePlaces(lakeBefore.cells, lakeAfter.cells))).toBe(true);
    expect(isSamePlace(comparePlaces(campusBefore.cells, campusAfter.cells))).toBe(true);
    expect(isSamePlace(comparePlaces(lakeBefore.cells, campusAfter.cells))).toBe(false);
    expect(isSamePlace(comparePlaces(campusBefore.cells, lakeAfter.cells))).toBe(false);
  });

  it("accepts the right action type", () => {
    expect(couldShowType("community_cleanup", [lakeBefore.typeScores, lakeAfter.typeScores])).toBe(
      true,
    );
    expect(couldShowType("tree_planting", [campusBefore.typeScores, campusAfter.typeScores])).toBe(
      true,
    );
  });
});
