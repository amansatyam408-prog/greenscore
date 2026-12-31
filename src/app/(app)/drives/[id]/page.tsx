import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionMap } from "@/components/map/action-map";
import { ShareButton } from "@/components/share-button";
import { buttonClass } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatTimeRange, todayInIndia } from "@/lib/dates";
import type { Role } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { getDriveForViewer, type DriveDetails } from "@/server/queries/drives";
import { CancelForm } from "./cancel-form";
import { MembershipForm } from "./membership-form";

export const metadata: Metadata = { title: "Drive" };

/** What happened with the drive's points, from the viewer's side. */
function describeResult({ action, attended, isOrganiser }: DriveDetails): string {
  if (!action) return "";
  const isCounted = isOrganiser || attended;
  if (action.status === "approved") {
    if (isCounted) return `Approved. You got ${action.points ?? 0} points.`;
    return "Approved. Everyone the organiser marked as present got points.";
  }
  if (action.status === "rejected") return "A moderator didn't approve it, so nobody got points.";
  return isCounted
    ? "Waiting for a moderator. You get points if they approve it."
    : "Waiting for a moderator.";
}

export default async function DrivePage({ params, searchParams }: PageProps<"/drives/[id]">) {
  const user = await requireUser();
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();

  const drive = await getDriveForViewer(id, { id: user.id, role: user.role as Role });
  if (!drive) notFound();

  const isOpen = drive.phase === "upcoming" || drive.phase === "ongoing";
  const canOpenAction = drive.isOrganiser || drive.isStaff || drive.action?.status === "approved";
  const details = [
    { label: "When", value: formatTimeRange(drive.startsAt, drive.endsAt) },
    { label: "Where", value: `${drive.locationName}, ${drive.city}` },
    { label: "Work", value: ACTION_TYPE_DETAILS[drive.type].label },
    { label: "Organiser", value: drive.isOrganiser ? "You" : drive.organiserName },
    {
      label: "Joined",
      value: drive.capacity === null ? drive.joined : `${drive.joined} of ${drive.capacity}`,
    },
  ];

  return (
    <>
      <PageHeader
        title={drive.title}
        action={isOpen && <ShareButton path={`/drives/${drive.id}`} title={drive.title} />}
      />

      {saved && isOpen && (
        <div className="mb-5">
          <FormMessage tone="success">
            Your drive is published. Share the link so people can join.
          </FormMessage>
        </div>
      )}
      {drive.phase === "cancelled" && (
        <div className="mb-5 rounded-control bg-clay-soft px-4 py-3 text-clay">
          <p className="font-semibold">This drive was cancelled</p>
          <p className="break-words">{drive.cancelReason}</p>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_19rem]">
        <div className="grid gap-5">
          {drive.action && (
            <Panel title="Result">
              <p className="p-5">
                {describeResult(drive)}{" "}
                {canOpenAction && (
                  <Link
                    href={`/actions/${drive.action.id}`}
                    className="font-semibold text-leaf underline"
                  >
                    See the work
                  </Link>
                )}
              </p>
            </Panel>
          )}

          {drive.canLog && (
            <Panel title="Log what you did">
              <div className="p-5">
                <p className="max-w-[60ch]">
                  Add the photos once and tick who came. After approval, you and everyone you ticked
                  get the points. You have 30 days.
                </p>
                <Link
                  href={`/actions/new?drive=${drive.id}`}
                  className={buttonClass("primary", "mt-4")}
                >
                  Log this drive
                </Link>
              </div>
            </Panel>
          )}

          <Panel title="About this drive">
            <p className="max-w-[65ch] p-5 break-words whitespace-pre-line">{drive.description}</p>
          </Panel>

          {drive.names && (
            <Panel title={`Who joined (${drive.names.length})`}>
              {drive.names.length > 0 ? (
                <ul className="divide-y divide-line px-5">
                  {drive.names.map((person) => (
                    <li key={person.id} className="py-3 break-words">
                      {person.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-5 text-muted">Nobody yet.</p>
              )}
            </Panel>
          )}
          {drive.canCancel && <CancelForm driveId={drive.id} />}
        </div>

        <div className="grid gap-5 max-lg:order-first">
          <Panel>
            <dl className="divide-y divide-line px-5">
              {details.map((detail) => (
                <div key={detail.label} className="py-3">
                  <dt className="text-sm text-muted">{detail.label}</dt>
                  <dd className="font-semibold break-words">{detail.value}</dd>
                </div>
              ))}
            </dl>
            {isOpen && !drive.isOrganiser && !drive.action && (
              <div className="border-t border-line p-5">
                {drive.isJoined || !drive.joinBlock ? (
                  <MembershipForm driveId={drive.id} isJoined={drive.isJoined} />
                ) : (
                  <p className="font-semibold">{drive.joinBlock}</p>
                )}
                <p className="mt-3 text-sm text-muted">
                  {drive.isJoined
                    ? "Find the organiser when you arrive, so they can mark you as present."
                    : "The organiser and moderators will see your name. Other members only see how many joined."}
                </p>
              </div>
            )}
          </Panel>
          <ActionMap
            points={[
              {
                id: drive.id,
                type: drive.type,
                locationName: drive.locationName,
                occurredOn: todayInIndia(drive.startsAt),
                latitude: drive.latitude,
                longitude: drive.longitude,
              },
            ]}
            label={`Map showing ${drive.locationName}`}
          />
          <a
            href={`https://www.openstreetmap.org/?mlat=${drive.latitude}&mlon=${drive.longitude}#map=17/${drive.latitude}/${drive.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="-mt-2 justify-self-start font-semibold text-leaf hover:underline"
          >
            Open a larger map
          </a>
        </div>
      </div>
    </>
  );
}
