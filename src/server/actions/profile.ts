"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireUser } from "@/lib/session";
import { updateProfileSchema } from "@/lib/validation";
import { deleteAccount } from "@/server/account/delete";
import { describeIssues, fail, failFields } from "./form-errors";
import type { FormState } from "./form-state";

export async function updateProfile(_state: FormState, formData: FormData): Promise<FormState> {
  const currentUser = await requireUser();
  const parsed = updateProfileSchema.safeParse({
    name: formData.get("name"),
    city: formData.get("city"),
    isPublic: formData.get("isPublic"),
  });

  if (!parsed.success) {
    return describeIssues(parsed.error);
  }

  await db.update(user).set(parsed.data).where(eq(user.id, currentUser.id));
  revalidatePath("/", "layout");
  return { status: "success", message: "Profile saved." };
}

export async function deleteOwnAccount(_state: FormState, formData: FormData): Promise<FormState> {
  const currentUser = await requireUser();
  const typed = String(formData.get("email")).trim().toLowerCase();
  if (typed !== currentUser.email.toLowerCase()) {
    return failFields({ email: ["This isn't the email of this account"] });
  }

  const problem = await deleteAccount(currentUser.id);
  if (problem) return fail(problem);

  // The session is already gone. This clears its cookie.
  await auth.api.signOut({ headers: await headers() });
  redirect("/login?deleted=1");
}
