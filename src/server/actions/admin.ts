"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, ecoAction, evidencePhoto, user } from "@/db/schema";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { ROLES } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { removeActionSchema } from "@/lib/validation";
import { deletePhotoFiles } from "@/server/evidence/storage";
import { describeIssues, fail } from "./form-errors";
import type { FormState } from "./form-state";

const changeRoleSchema = z.object({ userId: z.string().min(1), role: z.enum(ROLES) });

export async function changeRole(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole("admin");
  const parsed = changeRoleSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return fail("Choose a valid role.");

  const { userId, role } = parsed.data;

  // Admins can't change themselves, which also guarantees one admin always remains.
  if (userId === admin.id) {
    return fail("You can't change your own role.");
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

  if (!changed) return fail("This user no longer exists.");

  revalidatePath("/admin");
  return { status: "success", message: "Role saved." };
}

/** Takes down an action with its photos and points, for example when a photo shows a child. */
export async function removeAction(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole("admin");
  const parsed = removeActionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return describeIssues(parsed.error);
  const { actionId, reason } = parsed.data;

  const storageKeys = await db.transaction(async (tx) => {
    const [action] = await tx
      .select({ type: ecoAction.type, locationName: ecoAction.locationName })
      .from(ecoAction)
      .where(eq(ecoAction.id, actionId))
      .for("update");
    if (!action) return null;

    const photos = await tx
      .select({ storageKey: evidencePhoto.storageKey })
      .from(evidencePhoto)
      .where(eq(evidencePhoto.actionId, actionId));
    await tx.delete(ecoAction).where(eq(ecoAction.id, actionId));
    await tx.insert(auditLog).values({
      actorId: admin.id,
      event: "action_removed",
      subjectId: actionId,
      details: {
        title: `${ACTION_TYPE_DETAILS[action.type].label}, ${action.locationName}`,
        reason,
      },
    });
    return photos.map((photo) => photo.storageKey);
  });
  if (!storageKeys) return fail("This action no longer exists.");

  await deletePhotoFiles(storageKeys);
  revalidatePath("/", "layout");
  redirect("/admin");
}
