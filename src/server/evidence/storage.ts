import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";
import { env } from "@/lib/env";

type Storage = {
  put(key: string, body: Buffer): Promise<void>;
  get(key: string): Promise<Uint8Array<ArrayBuffer> | null>;
  delete(key: string): Promise<void>;
};

function createLocalStorage(): Storage {
  const root = path.join(process.cwd(), ".data", "uploads");
  const resolve = (key: string) => path.join(root, key);

  return {
    async put(key, body) {
      await mkdir(path.dirname(resolve(key)), { recursive: true });
      await writeFile(resolve(key), body);
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(resolve(key)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async delete(key) {
      await rm(resolve(key), { force: true });
    },
  };
}

function createS3Storage(config: {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}): Storage {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    service: "s3",
  });
  const urlFor = (key: string) => `${config.endpoint.replace(/\/$/, "")}/${config.bucket}/${key}`;

  async function request(method: string, key: string, body?: Buffer) {
    const response = await client.fetch(urlFor(key), {
      method,
      body: body && new Uint8Array(body),
      headers: body && { "content-type": "image/webp" },
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(`Storage ${method} failed with status ${response.status}`);
    }
    return response;
  }

  return {
    async put(key, body) {
      const response = await request("PUT", key, body);
      if (!response.ok) throw new Error("Storage bucket not found");
    },
    async get(key) {
      const response = await request("GET", key);
      return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
    },
    async delete(key) {
      await request("DELETE", key);
    },
  };
}

function createStorage(): Storage {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;

  if (S3_ENDPOINT && S3_REGION && S3_BUCKET && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY) {
    return createS3Storage({
      endpoint: S3_ENDPOINT,
      region: S3_REGION,
      bucket: S3_BUCKET,
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY,
    });
  }

  // Vercel's disk is temporary, so photos saved there would silently disappear.
  if (process.env.VERCEL) throw new Error("Set the S3_* variables to store photos on Vercel.");
  return createLocalStorage();
}

let storage: Storage | undefined;
const getStorage = () => (storage ??= createStorage());

export type PhotoSize = "full" | "thumbnail";

const objectKey = (storageKey: string, size: PhotoSize) => `${storageKey}/${size}.webp`;

export async function savePhotoFiles(
  storageKey: string,
  files: { full: Buffer; thumbnail: Buffer },
): Promise<void> {
  await Promise.all([
    getStorage().put(objectKey(storageKey, "full"), files.full),
    getStorage().put(objectKey(storageKey, "thumbnail"), files.thumbnail),
  ]);
}

export function readPhotoFile(storageKey: string, size: PhotoSize) {
  return getStorage().get(objectKey(storageKey, size));
}

/** Never throws: a leftover file is harmless, and the user's change has already been saved. */
export async function deletePhotoFiles(storageKeys: string[]): Promise<void> {
  const results = await Promise.allSettled(
    storageKeys.flatMap((storageKey) => [
      getStorage().delete(objectKey(storageKey, "full")),
      getStorage().delete(objectKey(storageKey, "thumbnail")),
    ]),
  );
  for (const result of results) {
    if (result.status === "rejected") console.error("Could not delete a photo", result.reason);
  }
}
