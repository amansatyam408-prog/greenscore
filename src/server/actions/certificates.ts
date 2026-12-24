"use server";

import { and, count, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { certificate, pointEntry } from "@/db/schema";
import { createCode } from "@/lib/codes";
import { getTier, TIER_IDS } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { fail } from "./form-errors";
import type { FormState } from "./form-state";

const subjectSchema = z.union([
  z.object({ actionId: z.uuid() }),
  z.object({ tier: z.enum(TIER_IDS) }),
]);

export async function createCertificate(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const subject = subjectSchema.safeParse(Object.fromEntries(formData));
  if (!subject.success) return fail("Choose what the certificate is for.");
  const actionId = "actionId" in subject.data ? subject.data.actionId : null;
  const tier = "tier" in subject.data ? subject.data.tier : null;

  // One action's points, or everything the person has earned so far.
  const [earned] = await db
    .select({
      points: sql<number>`coalesce(sum(${pointEntry.points}), 0)`.mapWith(Number),
      actionCount: count(),
    })
    .from(pointEntry)
    .where(
      and(eq(pointEntry.userId, user.id), actionId ? eq(pointEntry.actionId, actionId) : undefined),
    );

  if (!earned || earned.actionCount === 0) {
    return fail("Certificates are for approved work, and this isn't approved yet.");
  }
  if (tier && earned.points < getTier(tier).minPoints) {
    return fail(`You haven't reached ${getTier(tier).name} yet.`);
  }

  await db
    .insert(certificate)
    .values({
      userId: user.id,
      code: createCode(),
      holderName: user.name,
      actionId,
      tier,
      ...earned,
    })
    .onConflictDoNothing();
  const [saved] = await db
    .select({ id: certificate.id })
    .from(certificate)
    .where(
      and(
        eq(certificate.userId, user.id),
        actionId ? eq(certificate.actionId, actionId) : eq(certificate.tier, tier!),
      ),
    );

  revalidatePath("/", "layout");
  redirect(`/certificates/${saved!.id}`);
}

/** Its code stops working at once, and a new certificate can be made for the same work. */
export async function deleteCertificate(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("certificateId"));
  if (!id.success) return;

  await db
    .delete(certificate)
    .where(and(eq(certificate.id, id.data), eq(certificate.userId, user.id)));
  revalidatePath("/", "layout");
  redirect("/certificates?deleted=1");
}
