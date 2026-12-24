const DEFAULT_PATH = "/dashboard";

/** Request header with the requested path, set by `proxy.ts`. */
export const PATH_HEADER = "x-greenscore-path";

/** Accepts only same-site paths, so a crafted login link can't send users elsewhere. */
export function safeRedirectPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/")) return DEFAULT_PATH;

  const base = "http://internal.invalid";
  try {
    const url = new URL(value, base);
    return url.origin === base ? url.pathname + url.search : DEFAULT_PATH;
  } catch {
    return DEFAULT_PATH;
  }
}
