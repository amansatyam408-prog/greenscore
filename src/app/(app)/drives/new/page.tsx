import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/layout";
import { addDays, todayInIndia } from "@/lib/dates";
import { MAX_DAYS_AHEAD } from "@/lib/drives";
import { requireUser } from "@/lib/session";
import { DriveForm } from "./drive-form";

export const metadata: Metadata = { title: "Plan a drive" };

export default async function NewDrivePage() {
  const user = await requireUser();
  const today = todayInIndia();

  return (
    <>
      <PageHeader
        title="Plan a drive"
        description="Pick a time and a public place. Other members can see both, and that you're organising it."
      />
      <DriveForm city={user.city} today={today} latestDate={addDays(today, MAX_DAYS_AHEAD)} />
    </>
  );
}
