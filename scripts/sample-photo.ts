import { readFile } from "node:fs/promises";
import sharp from "sharp";
import type { ActionType } from "../src/lib/action-types";
import type { PhotoKind } from "../src/lib/evidence";

const WIDTH = 1200;
const HEIGHT = 900;
const HORIZON = 430;

const SKIES = ["#bcdcf0", "#f3d9b1", "#cfe3e8", "#e9d5c9"];
const GROUNDS = ["#9aa876", "#b7a27c", "#8fa37a", "#a89a86"];
const LITTER = ["#e4572e", "#f7f7f2", "#2e86ab", "#f6c445", "#7d8597"];

type Random = () => number;

/** The same seed always gives the same picture, so before and after share one place. */
function createRandom(seed: number): Random {
  let state = seed * 7919 + 17;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const pick = <T>(random: Random, items: T[]): T => items[Math.floor(random() * items.length)]!;
const repeat = (count: number, draw: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => draw(index)).join("");

function drawLitter(random: Random, count: number): string {
  return repeat(count, () => {
    const x = 80 + random() * (WIDTH - 160);
    const y = HORIZON + 90 + random() * (HEIGHT - HORIZON - 150);
    const size = 18 + ((y - HORIZON) / (HEIGHT - HORIZON)) * 46;
    return `<rect x="${x}" y="${y}" width="${size}" height="${size * 0.6}" rx="5" fill="${pick(random, LITTER)}" transform="rotate(${random() * 180} ${x} ${y})"/>`;
  });
}

const drawSack = (x: number) =>
  `<path d="M${x} 760q-22-120 40-150l20-26 20 26q62 30 40 150z" fill="#33473f"/>`;

const drawSapling = (x: number, y: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="52" ry="15" fill="#6b4a2f"/><path d="M${x} ${y}V${y - 130}" stroke="#5b4028" stroke-width="8"/><circle cx="${x}" cy="${y - 150}" r="42" fill="#3e8e4f"/><circle cx="${x + 26}" cy="${y - 118}" r="28" fill="#57a864"/>`;

const drawBin = (x: number, color: string) =>
  `<path d="M${x} 540h170l-16 240h-138z" fill="${color}"/><rect x="${x - 12}" y="516" width="194" height="32" rx="8" fill="${color}"/><circle cx="${x + 85}" cy="660" r="34" fill="#fff" opacity=".85"/>`;

const drawPerson = (x: number, y: number, color: string) =>
  `<circle cx="${x}" cy="${y - 150}" r="30" fill="#8d5b3e"/><path d="M${x - 46} ${y}v-70q0-46 46-46t46 46v70z" fill="${color}"/>`;

function drawSubject(type: ActionType, kind: PhotoKind, random: Random): string {
  const isBefore = kind === "before";

  switch (type) {
    case "community_cleanup":
      return isBefore
        ? drawLitter(random, 60)
        : repeat(2 + Math.floor(random() * 3), (index) => drawSack(720 + index * 110));
    case "tree_planting":
      return repeat(5, (index) => {
        const x = 160 + index * 215 + random() * 40;
        const y = 640 + random() * 150;
        return isBefore
          ? `<ellipse cx="${x}" cy="${y}" rx="52" ry="18" fill="#4d3522"/>`
          : drawSapling(x, y);
      });
    case "waste_segregation":
      return isBefore ? drawLitter(random, 80) : drawBin(340, "#2f7d4f") + drawBin(610, "#2b6cb0");
    case "water_conservation":
      return `<path d="M560 800V500h150v60" fill="none" stroke="#6c7a80" stroke-width="42"/>${
        isBefore
          ? '<path d="M710 575v220" stroke="#5fb0d6" stroke-width="16"/><ellipse cx="710" cy="810" rx="300" ry="46" fill="#5fb0d6" opacity=".8"/>'
          : '<rect x="672" y="556" width="76" height="22" rx="6" fill="#d99a2b"/>'
      }`;
    case "awareness_drive":
      return `<rect x="420" y="330" width="360" height="190" rx="10" fill="#1f5a43"/>${repeat(
        10,
        (index) => drawPerson(150 + (index % 5) * 225, index < 5 ? 740 : 880, pick(random, LITTER)),
      )}`;
  }
}

/** Draws a simple stand-in for a real photo. Used for local sample data only. */
export async function drawSamplePhoto(
  type: ActionType,
  kind: PhotoKind,
  seed: number,
): Promise<Buffer> {
  const random = createRandom(seed + 1);
  const sky = pick(random, SKIES);
  const ground = pick(random, GROUNDS);
  const skyline = repeat(9, (index) => {
    const height = 60 + random() * 170;
    return `<rect x="${index * 140 - 20}" y="${HORIZON - height}" width="${90 + random() * 50}" height="${height}" fill="#6f7f86" opacity="${0.35 + random() * 0.3}"/>`;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${sky}"/>
    ${skyline}
    <rect y="${HORIZON}" width="${WIDTH}" height="${HEIGHT - HORIZON}" fill="${ground}"/>
    <path d="M0 ${HEIGHT}L420 ${HORIZON}h160L760 ${HEIGHT}z" fill="#fff" opacity=".16"/>
    ${drawSubject(type, kind, random)}
  </svg>`;

  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

/** An AI-generated photo from scripts/sample-photos, or an altered copy of it. */
export async function readSamplePhoto(
  name: string,
  kind: PhotoKind,
  isAltered = false,
): Promise<Buffer> {
  const photo = await readFile(new URL(`./sample-photos/${name}-${kind}.jpg`, import.meta.url));
  if (!isAltered) return photo;

  const { width, height } = await sharp(photo).metadata();
  return sharp(photo)
    .extract({
      left: Math.round(width * 0.06),
      top: Math.round(height * 0.04),
      width: Math.round(width * 0.88),
      height: Math.round(height * 0.88),
    })
    .flop()
    .jpeg({ quality: 60 })
    .toBuffer();
}
