"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, user } from "@/db/schema";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import type { FormState } from "./form-state";

const changeRoleSchema = z.object({ userId: z.string().min(1), role: z.enum(ROLES) });

export async function changeRole(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole("admin");
  const parsed = changeRoleSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { status: "error", message: "Choose a valid role." };

  const { userId, role } = parsed.data;

  // Admins can't change themselves, which also guarantees one admin always remains.
  if (userId === admin.id) {
    return { status: "error", message: "You can't change your own role." };
  }

  const changed = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");

    if (!target) return false;
    if (target.role === role) return true;

    await tx.update(user).set({ role }).where(eq(user.id, userId));
    await tx.insert(auditLog).values({
      actorId: admin.id,
      event: "role_changed",
      subjectId: userId,
      details: { from: target.role, to: role },
    });
    return true;
  });

  if (!changed) return { status: "error", message: "This user no longer exists." };

  revalidatePath("/admin");
  return { status: "success", message: "Role saved." };
}
