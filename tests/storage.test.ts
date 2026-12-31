import { afterEach, beforeEach, expect, test, vi } from "vitest";

const files = { full: Buffer.from("full photo"), thumbnail: Buffer.from("thumb") };
const fetchMock = vi.fn<typeof fetch>();

async function loadStorage() {
  vi.resetModules();
  return import("@/server/evidence/storage");
}

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://user:password@localhost/test");
  vi.stubEnv("BETTER_AUTH_SECRET", "a".repeat(32));
  vi.stubEnv("AWS_ENDPOINT_URL_S3", "https://storage.test");
  vi.stubEnv("AWS_REGION", "us-east-1");
  vi.stubEnv("AWS_ACCESS_KEY_ID", "key");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "secret");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

test("uploads pass the bytes to fetch, so Content-Length is sent", async () => {
  fetchMock.mockImplementation(async () => new Response());
  const { savePhotoFiles } = await loadStorage();
  await savePhotoFiles("evidence/1", files);

  // The full photo and its thumbnail are sent at the same time, in either order.
  const upload = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/full.webp"));
  const [url, init] = upload!;
  expect(url).toBe("https://storage.test/evidence/evidence/1/full.webp");
  expect(init?.body).toEqual(new Uint8Array(files.full));
  expect(new Headers(init?.headers).get("authorization")).toContain("AWS4-HMAC-SHA256");
});

test("a short storage outage is retried", async () => {
  fetchMock.mockImplementation(async () => new Response());
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  const { savePhotoFiles } = await loadStorage();
  await savePhotoFiles("evidence/1", files);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test("a rejected upload reports the storage error code", async () => {
  fetchMock.mockImplementation(
    async () => new Response("<Error><Code>AccessDenied</Code></Error>", { status: 403 }),
  );
  const { savePhotoFiles, StorageError } = await loadStorage();
  const upload = savePhotoFiles("evidence/1", files);
  await expect(upload).rejects.toThrow(StorageError);
  await expect(upload).rejects.toThrow("403, AccessDenied");
});
