import path from "node:path";
import { InferenceSession, Tensor } from "onnxruntime-node";
import sharp from "sharp";
import { toBits, toTypeScores, type PhotoAnalysis } from "@/lib/photo-checks";

const INPUT_SIDE = 320;

let session: Promise<InferenceSession> | undefined;

function loadModel(): Promise<InferenceSession> {
  session ??= InferenceSession.create(path.join(process.cwd(), "models", "photo-checks.onnx"), {
    // The app has one or two processors, so more threads only add overhead.
    intraOpNumThreads: 1,
  }).catch((error: unknown) => {
    session = undefined;
    throw error;
  });
  return session;
}

/** Runs the model on a stored thumbnail. It was trained on photos of that size. */
export async function analysePhoto(thumbnail: Uint8Array): Promise<PhotoAnalysis> {
  const [model, pixels] = await Promise.all([
    loadModel(),
    sharp(thumbnail)
      .resize(INPUT_SIDE, INPUT_SIDE, { fit: "fill" })
      .toColourspace("srgb")
      .removeAlpha()
      .raw()
      .toBuffer(),
  ]);

  const output = await model.run({
    photo: new Tensor("uint8", pixels, [1, INPUT_SIDE, INPUT_SIDE, 3]),
  });
  const read = (name: string) => output[name]!.data as Float32Array;

  return {
    appearance: toBits(read("appearance")),
    layout: toBits(read("layout")),
    typeScores: toTypeScores(read("types")),
    cells: read("cells"),
  };
}
