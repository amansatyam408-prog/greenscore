import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { PATH_HEADER, safeRedirectPath } from "./redirect";
import { hasRole, type Role } from "./roles";

export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const path = safeRedirectPath((await headers()).get(PATH_HEADER) ?? undefined);
  redirect(`/login?next=${encodeURIComponent(path)}`);
}

/** Responds with 404 instead of 403, so staff pages aren't revealed to other users. */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (!hasRole(user.role as Role, role)) notFound();
  return user;
}
