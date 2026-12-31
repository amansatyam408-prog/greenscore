import { ACTION_TYPES, type ActionType } from "./action-types";

/** Change this whenever models/photo-checks.onnx changes, so that old results are replaced. */
export const MODEL_VERSION = 1;

/** The model compares photos as a grid of cells, each described by a list of numbers. */
const GRID_SIDE = 20;
const CELL_COUNT = GRID_SIDE * GRID_SIDE;
const CELL_LENGTH = 112;
export const APPEARANCE_BITS = 960;
export const LAYOUT_BITS = 1792;

/*
 * These limits were chosen on the training photos and then measured on other photos.
 * ml/README.md has the results.
 */

/** Two photos count as copies when fewer bits than this differ in either fingerprint. */
export const MAX_APPEARANCE_DIFFERENCE = Math.floor(APPEARANCE_BITS * 0.22);
export const MAX_LAYOUT_DIFFERENCE = Math.floor(LAYOUT_BITS * 0.28);
const MIN_PLACE_MATCH = 0.4;
const MIN_TYPE_SCORE = 0.05;
const MIN_UNCHANGED_SIMILARITY = 0.45;

export type Fingerprint = {
  /** What is in the photo, wherever it is in the frame. Survives crops and mirroring. */
  appearance: string;
  /** What is where in the photo. Survives heavy compression. */
  layout: string;
};

export type PhotoAnalysis = Fingerprint & {
  /** How well the photo fits each action type, from 0 to 1. */
  typeScores: Record<ActionType, number>;
  cells: Float32Array;
};

/** One bit per number: is it above average? Postgres can compare these without loading them. */
export function toBits(values: Float32Array): string {
  return Array.from(values, (value) => (value > 0 ? "1" : "0")).join("");
}

function countDifferences(a: string, b: string): number {
  let different = 0;
  for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) different++;
  return different;
}

/**
 * Whether one photo looks like a copy of the other, even if it was cropped, mirrored or
 * compressed. Two photos taken from one spot can also match, so this isn't used within a pair.
 */
export function isSamePhoto(a: Fingerprint, b: Fingerprint): boolean {
  return (
    countDifferences(a.appearance, b.appearance) <= MAX_APPEARANCE_DIFFERENCE ||
    countDifferences(a.layout, b.layout) <= MAX_LAYOUT_DIFFERENCE
  );
}

/** How alike two cells are, from -1 to 1. */
function compareCells(before: Float32Array, a: number, after: Float32Array, b: number): number {
  let similarity = 0;
  for (let i = 0; i < CELL_LENGTH; i++) {
    similarity += before[a * CELL_LENGTH + i]! * after[b * CELL_LENGTH + i]!;
  }
  return similarity;
}

const MAX_SHIFT = 2;
const CHANGED_SHARE = 0.05;

/**
 * Whether the after photo is the before photo again. A careful citizen takes both from one spot,
 * so most of the frame is alike in honest pairs too. The difference is that work always changes
 * some of it. This looks at the 5% that changed most, and allows for a small crop.
 */
export function isUnchanged(before: Float32Array, after: Float32Array): boolean {
  const similarities: number[] = [];
  for (let a = 0; a < CELL_COUNT; a++) {
    const x = a % GRID_SIDE;
    const y = Math.floor(a / GRID_SIDE);
    let best = -1;
    for (let row = Math.max(0, y - MAX_SHIFT); row <= y + MAX_SHIFT && row < GRID_SIDE; row++) {
      for (let col = Math.max(0, x - MAX_SHIFT); col <= x + MAX_SHIFT && col < GRID_SIDE; col++) {
        best = Math.max(best, compareCells(before, a, after, row * GRID_SIDE + col));
      }
    }
    similarities.push(best);
  }
  similarities.sort((a, b) => a - b);
  return similarities[Math.floor(CELL_COUNT * CHANGED_SHARE)]! >= MIN_UNCHANGED_SIMILARITY;
}

const MAX_SHIFT_SPREAD = 0.1;

/**
 * How much of the background two photos share. 0 means nothing in common.
 *
 * Cells that are each other's best match are paired up. In two photos of one place, many pairs
 * have moved by the same distance in the same direction, because the camera moved. In photos of
 * different places the pairs are scattered.
 */
export function comparePlaces(before: Float32Array, after: Float32Array): number {
  const bestAfter = new Int32Array(CELL_COUNT);
  const bestAfterScore = new Float32Array(CELL_COUNT).fill(-Infinity);
  const bestBefore = new Int32Array(CELL_COUNT);
  const bestBeforeScore = new Float32Array(CELL_COUNT).fill(-Infinity);

  for (let a = 0; a < CELL_COUNT; a++) {
    for (let b = 0; b < CELL_COUNT; b++) {
      const similarity = compareCells(before, a, after, b);
      if (similarity > bestAfterScore[a]!) {
        bestAfterScore[a] = similarity;
        bestAfter[a] = b;
      }
      if (similarity > bestBeforeScore[b]!) {
        bestBeforeScore[b] = similarity;
        bestBefore[b] = a;
      }
    }
  }

  const pairs: { x: number; y: number; similarity: number }[] = [];
  for (let a = 0; a < CELL_COUNT; a++) {
    const b = bestAfter[a]!;
    if (bestBefore[b] !== a) continue;
    pairs.push({
      x: ((b % GRID_SIDE) - (a % GRID_SIDE)) / GRID_SIDE,
      y: (Math.floor(b / GRID_SIDE) - Math.floor(a / GRID_SIDE)) / GRID_SIDE,
      similarity: Math.max(0, bestAfterScore[a]!),
    });
  }

  let best = 0;
  for (const shift of pairs) {
    let agreement = 0;
    for (const pair of pairs) {
      const isClose =
        Math.abs(pair.x - shift.x) < MAX_SHIFT_SPREAD &&
        Math.abs(pair.y - shift.y) < MAX_SHIFT_SPREAD;
      if (isClose) agreement += pair.similarity;
    }
    best = Math.max(best, agreement);
  }
  return best / GRID_SIDE;
}

export const isSamePlace = (placeMatch: number) => placeMatch >= MIN_PLACE_MATCH;

/**
 * False only when none of the photos fit the claimed type. The model is too often wrong to name
 * the type itself, but it is reliable about types a photo clearly does not show.
 */
export function couldShowType(type: ActionType, photos: Record<ActionType, number>[]): boolean {
  return photos.length === 0 || photos.some((scores) => scores[type] >= MIN_TYPE_SCORE);
}

/** The model's last label is "other", which needs no name because it isn't an action type. */
export function toTypeScores(scores: Float32Array): Record<ActionType, number> {
  return Object.fromEntries(
    ACTION_TYPES.map((type, index) => [type, Number(scores[index]!.toFixed(4))]),
  ) as Record<ActionType, number>;
}
