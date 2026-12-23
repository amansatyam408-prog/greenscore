"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { updateProfileSchema } from "@/lib/validation";
import type { FormState } from "./form-state";

export async function updateProfile(_state: FormState, formData: FormData): Promise<FormState> {
  const currentUser = await requireUser();
  const parsed = updateProfileSchema.safeParse({
    name: formData.get("name"),
    city: formData.get("city"),
    isPublic: formData.get("isPublic"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  await db.update(user).set(parsed.data).where(eq(user.id, currentUser.id));
  revalidatePath("/", "layout");
  return { status: "success", message: "Profile saved." };
}
