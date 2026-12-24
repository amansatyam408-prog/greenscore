import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/layout";
import { addDays, todayInIndia } from "@/lib/dates";
import { MAX_ACTION_AGE_DAYS } from "@/lib/drives";
import { requireUser } from "@/lib/session";
import { getDriveToLog } from "@/server/queries/drives";
import { ActionForm } from "./action-form";

export const metadata: Metadata = { title: "Log an action" };

export default async function NewActionPage({ searchParams }: PageProps<"/actions/new">) {
  const user = await requireUser();
  const { drive: driveId } = await searchParams;
  const drive = typeof driveId === "string" ? await getDriveToLog(driveId, user.id) : null;
  if (driveId && !drive) notFound();
  const today = todayInIndia();

  return (
    <>
      <PageHeader
        title={drive ? `Log ${drive.title}` : "Log an action"}
        description={
          drive
            ? "One set of photos counts for everyone who came."
            : "Describe the work, mark the place and add your photos."
        }
      />
      <ActionForm today={today} earliestDate={addDays(today, -MAX_ACTION_AGE_DAYS)} drive={drive} />
    </>
  );
}
