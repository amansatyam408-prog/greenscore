import { randomUUID } from "node:crypto";
import "./load-env";

// Imported after the variables are loaded, because `env` is checked on import.
const { deletePhotoFiles, preparePhotoStorage, readPhotoFile, savePhotoFiles } =
  await import("../src/server/evidence/storage");

await preparePhotoStorage();

// Stops a deployment that could not save photos.
const key = `checks/${randomUUID()}`;
const sample = Buffer.from("storage check");
await savePhotoFiles(key, { full: sample, thumbnail: sample });
const saved = await readPhotoFile(key, "full");
await deletePhotoFiles([key]);
if (!saved || !sample.equals(saved)) throw new Error("A saved photo could not be read back.");

console.log("Photo storage is ready.");
