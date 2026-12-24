/**
 * Measures the photo checks on labelled photos, with the same code the app uses.
 *
 *     npm run checks:evaluate -- ../photos
 *
 * The folder contains test/<action type>/*, test/other/* and pairs/<name>-before.*, <name>-after.*.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { ACTION_TYPES, type ActionType } from "../src/lib/action-types";
import {
  comparePlaces,
  couldShowType,
  isSamePhoto,
  isSamePlace,
  isUnchanged,
  type PhotoAnalysis,
} from "../src/lib/photo-checks";
import { analysePhoto } from "../src/server/checks/model";
import { processImage } from "../src/server/evidence/images";

const [folder] = process.argv.slice(2);
if (!folder) throw new Error("Pass the folder that contains the photos.");

const percent = (part: number, whole: number) =>
  `${part} of ${whole} (${whole === 0 ? 0 : Math.round((100 * part) / whole)}%)`;

/** Test photos can be smaller than the app accepts, so they are enlarged first. */
async function analyse(input: Buffer): Promise<PhotoAnalysis> {
  const { width, height } = await sharp(input).metadata();
  const scale = Math.max(1, 640 / Math.min(width, height));
  const photo = await sharp(input)
    .flatten({ background: "#fff" })
    .resize(Math.round(width * scale))
    .jpeg({ quality: 95 })
    .toBuffer();
  return analysePhoto((await processImage(photo)).thumbnail);
}

type Size = { width: number; height: number };
const crop =
  (left: number, top: number, size: number) =>
  (photo: Sharp, { width, height }: Size) =>
    photo
      .extract({
        left: Math.round(left * width),
        top: Math.round(top * height),
        width: Math.floor(size * width),
        height: Math.floor(size * height),
      })
      .jpeg({ quality: 70 });

const EDITS: Record<string, (photo: Sharp, size: Size) => Sharp> = {
  "half size, heavy compression": (photo, { width }) =>
    photo.resize(Math.round(width / 2)).jpeg({ quality: 35 }),
  "cropped to 90%": crop(0.08, 0.03, 0.9),
  "cropped to 75%": crop(0.05, 0.2, 0.75),
  mirrored: (photo) => photo.flop().jpeg({ quality: 70 }),
  brighter: (photo) => photo.modulate({ brightness: 1.35 }).jpeg({ quality: 70 }),
  darker: (photo) => photo.modulate({ brightness: 0.65 }).jpeg({ quality: 70 }),
  "black bars added": (photo, { height }) => {
    const bar = Math.round(height * 0.18);
    return photo.extend({ top: bar, bottom: bar, background: "#000" }).jpeg({ quality: 60 });
  },
  "rotated by 4 degrees": (photo) => photo.rotate(4, { background: "#fff" }).jpeg({ quality: 70 }),
};

async function readPhotos(directory: string) {
  const names = (await readdir(directory)).sort();
  return Promise.all(
    names.map(async (name) => ({ name, input: await readFile(path.join(directory, name)) })),
  );
}

const test: { label: ActionType | "other"; name: string; input: Buffer; result: PhotoAnalysis }[] =
  [];
for (const label of [...ACTION_TYPES, "other"] as const) {
  for (const { name, input } of await readPhotos(path.join(folder, "test", label))) {
    test.push({ label, name, input, result: await analyse(input) });
  }
}

console.log(`\nAction type, ${test.length} photos`);
const work = test.filter((photo) => photo.label !== "other");
const unrelated = test.filter((photo) => photo.label === "other");
const isDoubted = (type: ActionType, { result }: { result: PhotoAnalysis }) =>
  !couldShowType(type, [result.typeScores]);
const wrongClaims = work.flatMap((photo) =>
  ACTION_TYPES.filter((type) => type !== photo.label).map((type) => isDoubted(type, photo)),
);
const unrelatedClaims = unrelated.flatMap((photo) =>
  ACTION_TYPES.map((type) => isDoubted(type, photo)),
);
const count = (values: boolean[]) => percent(values.filter(Boolean).length, values.length);
console.log(
  "  right type, wrongly doubted:",
  count(work.map((photo) => isDoubted(photo.label as ActionType, photo))),
);
console.log("  wrong type, doubted:", count(wrongClaims));
console.log("  unrelated photo, doubted:", count(unrelatedClaims));

console.log("\nCopied photos");
const strangers = test.flatMap((a, index) =>
  test.slice(index + 1).map((b) => isSamePhoto(a.result, b.result)),
);
console.log("  different photos, wrongly called copies:", count(strangers));
for (const [name, edit] of Object.entries(EDITS)) {
  const found: boolean[] = [];
  const foundInPair: boolean[] = [];
  for (const { input, result } of test) {
    const flat = await sharp(input)
      .flatten({ background: "#fff" })
      .png()
      .toBuffer({ resolveWithObject: true });
    const copy = await edit(sharp(flat.data), flat.info).toBuffer();
    const copied = await analyse(copy);
    found.push(isSamePhoto(result, copied));
    foundInPair.push(isUnchanged(result.cells, copied.cells));
  }
  console.log(`  ${name}, found:`, count(found), "within a pair:", count(foundInPair));
}

console.log("\nBefore and after");
const pairs = new Map<string, Partial<Record<"before" | "after", PhotoAnalysis>>>();
for (const { name, input } of await readPhotos(path.join(folder, "pairs"))) {
  const [, pair, kind] = /^(.+)-(before|after)\.\w+$/.exec(name)!;
  pairs.set(pair!, { ...pairs.get(pair!), [kind!]: await analyse(input) });
}
const same: number[] = [];
const different: number[] = [];
const copies: boolean[] = [];
for (const [name, { before }] of pairs) {
  for (const [otherName, { after }] of pairs) {
    const match = comparePlaces(before!.cells, after!.cells);
    (name === otherName ? same : different).push(match);
    if (name === otherName) copies.push(isUnchanged(before!.cells, after!.cells));
  }
}
console.log("  same place, recognised:", count(same.map(isSamePlace)));
console.log("  different places, noticed:", count(different.map((match) => !isSamePlace(match))));
console.log("  real pairs, wrongly called copies:", count(copies));
