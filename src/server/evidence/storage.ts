import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";
import { env } from "@/lib/env";

type Storage = {
  put(key: string, body: Buffer): Promise<void>;
  get(key: string): Promise<Uint8Array<ArrayBuffer> | null>;
  delete(key: string): Promise<void>;
  /** Creates the bucket or folder if it is missing. */
  prepare(): Promise<void>;
  isReady(): Promise<boolean>;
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
    async prepare() {
      await mkdir(root, { recursive: true });
    },
    async isReady() {
      return true;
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
  const bucketUrl = `${config.endpoint.replace(/\/$/, "")}/${config.bucket}`;

  async function request(method: string, key: string, body?: Buffer) {
    const response = await client.fetch(`${bucketUrl}/${key}`, {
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
    async prepare() {
      if (await this.isReady()) return;
      const response = await client.fetch(bucketUrl, { method: "PUT" });
      if (!response.ok) {
        throw new Error(`Could not create the photo bucket. Status ${response.status}`);
      }
    },
    async isReady() {
      const response = await client.fetch(bucketUrl, { method: "HEAD" });
      return response.ok;
    },
  };
}

function createStorage(): Storage {
  const { AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = env;

  if (AWS_ENDPOINT_URL_S3 && AWS_REGION && AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY) {
    return createS3Storage({
      endpoint: AWS_ENDPOINT_URL_S3,
      region: AWS_REGION,
      bucket: env.PHOTO_BUCKET,
      accessKeyId: AWS_ACCESS_KEY_ID,
      secretAccessKey: AWS_SECRET_ACCESS_KEY,
    });
  }

  // Vercel's disk is temporary, so photos saved there would silently disappear.
  if (process.env.VERCEL) throw new Error("Set the AWS_* variables to store photos on Vercel.");
  return createLocalStorage();
}

let storage: Storage | undefined;
const getStorage = () => (storage ??= createStorage());

export const preparePhotoStorage = () => getStorage().prepare();
export const isPhotoStorageReady = () => getStorage().isReady();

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
