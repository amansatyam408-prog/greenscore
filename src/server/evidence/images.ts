import { createHash } from "node:crypto";
import sharp from "sharp";

const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);
const MAX_INPUT_PIXELS = 40_000_000;
const MIN_SIDE = 320;
const FULL_SIDE = 1600;
const THUMBNAIL_SIDE = 480;

export class InvalidImageError extends Error {}

export type ProcessedImage = {
  full: Buffer;
  thumbnail: Buffer;
  sha256: string;
  width: number;
  height: number;
};

/**
 * Re-encodes an upload to WebP. This proves the file really is an image and
 * drops all metadata, including the photographer's exact location.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  try {
    const source = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).autoOrient();
    const { format, width, height } = await source.metadata();

    if (!ACCEPTED_FORMATS.has(format)) {
      throw new InvalidImageError("Use a JPG, PNG or WebP photo.");
    }
    if (Math.min(width, height) < MIN_SIDE) {
      throw new InvalidImageError(`The photo is too small. Each side needs ${MIN_SIDE} pixels.`);
    }

    const resize = (side: number, quality: number) =>
      source
        .clone()
        .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });

    const [full, thumbnail] = await Promise.all([
      resize(FULL_SIDE, 78),
      resize(THUMBNAIL_SIDE, 70),
    ]);

    return {
      full: full.data,
      thumbnail: thumbnail.data,
      sha256: createHash("sha256").update(full.data).digest("hex"),
      width: full.info.width,
      height: full.info.height,
    };
  } catch (error) {
    if (error instanceof InvalidImageError) throw error;
    throw new InvalidImageError("This file couldn't be read as a photo.", { cause: error });
  }
}
