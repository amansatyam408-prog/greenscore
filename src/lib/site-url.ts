import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/** Absolute address of a page, for QR codes and anything else that leaves the site. */
export async function getSiteUrl(path: string): Promise<string> {
  if (env.BETTER_AUTH_URL) return new URL(path, env.BETTER_AUTH_URL).href;

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return new URL(path, `${protocol}://${host}`).href;
}
