"use server";

import { and, count, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { ecoAction } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { createActionSchema } from "@/lib/validation";
import type { FormState } from "./form-state";

const DAILY_LIMIT = 10;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

export async function createAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = createActionSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const [recent] = await db
    .select({ total: count() })
    .from(ecoAction)
    .where(
      and(
        eq(ecoAction.userId, user.id),
        gte(ecoAction.createdAt, new Date(Date.now() - DAY_IN_MS)),
      ),
    );

  if ((recent?.total ?? 0) >= DAILY_LIMIT) {
    return {
      status: "error",
      message: `You can log ${DAILY_LIMIT} actions in 24 hours. Try again later.`,
    };
  }

  await db.insert(ecoAction).values({ ...parsed.data, userId: user.id });
  revalidatePath("/", "layout");
  redirect("/actions?logged=1");
}

/** Citizens can withdraw their own actions until a decision has been made. */
export async function withdrawAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = z.uuid().safeParse(formData.get("actionId"));
  if (!id.success) return;

  await db
    .delete(ecoAction)
    .where(
      and(
        eq(ecoAction.id, id.data),
        eq(ecoAction.userId, user.id),
        eq(ecoAction.status, "pending"),
      ),
    );
  revalidatePath("/", "layout");
}
