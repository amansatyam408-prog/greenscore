import Link from "next/link";
import { formatTimeRange } from "@/lib/dates";
import { canLogDrive, getJoinBlock } from "@/lib/drives";
import type { DriveRecord } from "@/server/queries/drives";
import { ActionIcon } from "./action-icon";

/** The one thing worth knowing about this drive from the viewer's side. */
function getNote(drive: DriveRecord): { text: string; isUrgent?: boolean } | null {
  if (drive.phase === "cancelled") return { text: "Cancelled", isUrgent: true };
  if (drive.isOrganiser && canLogDrive(drive)) {
    return { text: "Log what you did", isUrgent: true };
  }
  if (drive.isOrganiser) return { text: "You organise this" };
  if (drive.isJoined) return { text: drive.phase === "finished" ? "You joined" : "You're going" };
  if (drive.phase !== "finished" && getJoinBlock(drive)) return { text: "Full" };
  return null;
}

export function DriveRow({ drive }: { drive: DriveRecord }) {
  const note = getNote(drive);
  // The organiser takes part too.
  const people = drive.joined + 1;

  return (
    <li className="grid grid-cols-[auto_1fr_auto] gap-x-4 px-5 py-4">
      <span className="mt-0.5 text-leaf">
        <ActionIcon type={drive.type} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold break-words">
          <Link href={`/drives/${drive.id}`} className="hover:text-leaf hover:underline">
            {drive.title}
          </Link>
        </p>
        <p className="mt-0.5">{formatTimeRange(drive.startsAt, drive.endsAt)}</p>
        <p className="mt-1 text-sm break-words text-muted">
          {drive.locationName}, {drive.city}. {people} {people === 1 ? "person" : "people"}
        </p>
      </div>
      {note && (
        <span
          className={`h-fit rounded-full px-2.5 py-0.5 text-sm font-semibold ${
            note.isUrgent ? "bg-marigold-soft text-marigold-ink" : "bg-leaf-soft text-leaf-deep"
          }`}
        >
          {note.text}
        </span>
      )}
    </li>
  );
}
