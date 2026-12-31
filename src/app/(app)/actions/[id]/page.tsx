import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionMap } from "@/components/map/action-map";
import { Photo, photoUrl } from "@/components/photo";
import { StatusPill } from "@/components/status-pill";
import { FormMessage } from "@/components/ui/field";
import { PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getPhotoLabel, type LocationSource } from "@/lib/evidence";
import { distanceBetween, formatDistance } from "@/lib/geo";
import { hasRole, type Role } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { getActionForViewer, type ActionDetails } from "@/server/queries/actions";
import { WithdrawButton } from "../withdraw-button";
import { AppealForm } from "./appeal-form";
import { PhotoForm } from "./photo-form";
import { RemoveForm } from "./remove-form";
import { ReviewHistory } from "./review-history";
import { ReviewPanel } from "./review-panel";

export const metadata: Metadata = { title: "Action" };

const SOURCE_LABELS: Record<LocationSource, string> = {
  device: "Phone location",
  photo: "Location saved in the photo",
  map: "Placed by hand on the map",
};

function describePhoto(
  photo: ActionDetails["photos"][number],
  position: ActionDetails["position"],
) {
  const facts = [
    photo.takenAt && `Taken ${formatDateTime(photo.takenAt)}`,
    photo.position &&
      position &&
      `${formatDistance(distanceBetween(photo.position, position))} from the pin`,
  ].filter(Boolean);
  return facts.length > 0 ? facts.join(", ") : "No date or location saved in this photo";
}

export default async function ActionPage({ params, searchParams }: PageProps<"/actions/[id]">) {
  const user = await requireUser();
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();

  const action = await getActionForViewer(id, { id: user.id, role: user.role as Role });
  if (!action) notFound();

  const canEdit = action.isOwner && action.status === "pending";

  return (
    <>
      <PageHeader
        title={ACTION_TYPE_DETAILS[action.type].label}
        description={`${action.locationName}, ${formatDate(action.occurredOn)}`}
        action={
          <div className="flex items-center gap-4">
            {action.points !== null && (
              <span className="text-4xl heading text-leaf figures">+{action.points}</span>
            )}
            <StatusPill status={action.needsPhotos ? "needsPhotos" : action.status} />
          </div>
        }
      />

      {saved && canEdit && (
        <div className="mb-5">
          <FormMessage tone="success">
            {action.needsPhotos
              ? "Action saved. Add the photos below to send it for review."
              : "Action saved. It's now waiting for review."}
          </FormMessage>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_19rem]">
        <div className="grid gap-5">
          <ReviewHistory action={action} />

          {action.appealDeadline && (
            <Panel title="Appeal this decision">
              <AppealForm actionId={action.id} deadline={formatDate(action.appealDeadline)} />
            </Panel>
          )}

          {action.photos.length > 0 && (
            <Panel className="grid gap-4 p-4 sm:grid-cols-2">
              {action.photos.map((photo) => {
                const label = getPhotoLabel(action.type, photo.kind);
                return (
                  <figure key={photo.id}>
                    <a href={photoUrl(photo.id)} target="_blank" rel="noreferrer">
                      <Photo
                        id={photo.id}
                        size="full"
                        alt={`${label}, ${action.locationName}`}
                        className="aspect-4/3 w-full rounded-control bg-mist object-cover"
                      />
                    </a>
                    <figcaption className="mt-2">
                      <span className="font-semibold">{label}</span>
                      {action.hasFullAccess && (
                        <span className="block text-sm text-muted">
                          {describePhoto(photo, action.position)}
                        </span>
                      )}
                    </figcaption>
                  </figure>
                );
              })}
            </Panel>
          )}

          {canEdit && (
            <Panel title={action.needsPhotos ? "Add photos" : "Replace photos"}>
              <PhotoForm
                key={action.photos.map((photo) => photo.id).join()}
                actionId={action.id}
                type={action.type}
              />
            </Panel>
          )}

          <Panel title="What was done">
            <p className="max-w-[65ch] p-5 break-words">{action.description}</p>
          </Panel>

          {action.drive?.attendeeNames && (
            <Panel title={`Who came (${action.drive.attendeeCount})`}>
              <p className="border-b border-line px-5 py-3.5 text-muted">
                {action.status === "approved"
                  ? "These people got the same points as the organiser."
                  : "The organiser marked these people as present. They get the same points if this is approved."}
              </p>
              {action.drive.attendeeCount > 0 ? (
                <ul className="divide-y divide-line px-5">
                  {action.drive.attendeeNames.map((name, index) => (
                    <li key={index} className="py-3 break-words">
                      {name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-5">Nobody besides the organiser.</p>
              )}
            </Panel>
          )}

          <ReviewPanel action={action} />
        </div>

        <div className="grid gap-5">
          {action.position && (
            <div>
              <ActionMap
                points={[
                  {
                    id: action.id,
                    type: action.type,
                    locationName: action.locationName,
                    occurredOn: action.occurredOn,
                    ...action.position,
                  },
                ]}
                label={`Map showing ${action.locationName}`}
              />
              <p className="mt-2 text-sm text-muted">
                {action.locationSource
                  ? `${SOURCE_LABELS[action.locationSource]}${
                      action.locationAccuracy === null
                        ? ""
                        : `, accurate to ${formatDistance(action.locationAccuracy)}`
                    }`
                  : "Position is approximate"}
              </p>
            </div>
          )}
          <Panel title="Details">
            <dl className="divide-y divide-line px-5">
              {[
                ...(action.drive
                  ? [
                      {
                        label: "Drive",
                        value: (
                          <Link href={`/drives/${action.drive.id}`} className="text-leaf underline">
                            {action.drive.title}
                          </Link>
                        ),
                      },
                    ]
                  : []),
                { label: "Logged by", value: action.authorName },
                { label: "People involved", value: action.participants },
                { label: "Logged on", value: formatDate(action.createdAt) },
              ].map((detail) => (
                <div key={detail.label} className="flex justify-between gap-4 py-3">
                  <dt className="text-muted">{detail.label}</dt>
                  <dd className="text-right font-semibold">{detail.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {canEdit && <WithdrawButton actionId={action.id} />}
          {hasRole(user.role as Role, "admin") && <RemoveForm actionId={action.id} />}
        </div>
      </div>
    </>
  );
}
