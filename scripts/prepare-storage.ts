import "./load-env";

// Imported after the variables are loaded, because `env` is checked on import.
const { preparePhotoStorage } = await import("../src/server/evidence/storage");

await preparePhotoStorage();
console.log("Photo storage is ready.");
