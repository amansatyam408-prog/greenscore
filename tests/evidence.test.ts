import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { hasRequiredPhotos } from "@/lib/evidence";
import { InvalidImageError, processImage } from "@/server/evidence/images";

const createImage = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#3b7a57" } });

describe("hasRequiredPhotos", () => {
  it("needs both photos, except for awareness drives", () => {
    expect(hasRequiredPhotos("community_cleanup", ["after"])).toBe(false);
    expect(hasRequiredPhotos("community_cleanup", ["before", "after"])).toBe(true);
    expect(hasRequiredPhotos("awareness_drive", ["after"])).toBe(true);
    expect(hasRequiredPhotos("awareness_drive", [])).toBe(false);
  });
});

describe("processImage", () => {
  it("shrinks a large photo and creates a thumbnail", async () => {
    const result = await processImage(await createImage(4000, 3000).jpeg().toBuffer());
    expect(result).toMatchObject({ width: 1600, height: 1200 });
    expect(await sharp(result.thumbnail).metadata()).toMatchObject({ width: 480, format: "webp" });
  });

  it("removes the location and applies the camera's rotation", async () => {
    const input = await createImage(800, 600)
      .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "25/1 35/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const result = await processImage(input);
    expect((await sharp(result.full).metadata()).exif).toBeUndefined();
    expect(result).toMatchObject({ width: 600, height: 800 });
  });

  it("gives the same photo the same fingerprint", async () => {
    const input = await createImage(640, 480).jpeg().toBuffer();
    const [first, second] = await Promise.all([processImage(input), processImage(input)]);
    expect(first.sha256).toBe(second.sha256);
  });

  it.each([
    ["a web page renamed to .jpg", () => Buffer.from("<html><script>alert(1)</script></html>")],
    [
      "an SVG",
      () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"/>'),
    ],
    ["a tiny image", () => createImage(100, 100).png().toBuffer()],
    [
      "a damaged photo",
      async () => (await createImage(800, 600).jpeg().toBuffer()).subarray(0, 300),
    ],
  ])("rejects %s", async (_name, createInput) => {
    await expect(processImage(await createInput())).rejects.toBeInstanceOf(InvalidImageError);
  });
});
