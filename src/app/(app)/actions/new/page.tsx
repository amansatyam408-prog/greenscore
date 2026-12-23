import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { addDays, todayInIndia } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { MAX_ACTION_AGE_DAYS } from "@/lib/validation";
import { ActionForm } from "./action-form";

export const metadata: Metadata = { title: "Log an action" };

export default async function NewActionPage() {
  await requireUser();
  const today = todayInIndia();

  return (
    <>
      <PageHeader
        title="Log an action"
        description="Describe the work, mark the place and add your photos."
      />
      <ActionForm today={today} earliestDate={addDays(today, -MAX_ACTION_AGE_DAYS)} />
    </>
  );
}
