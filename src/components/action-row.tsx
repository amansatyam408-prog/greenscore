import Link from "next/link";
import type { ReactNode } from "react";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatDate } from "@/lib/dates";
import { getPhotoLabel } from "@/lib/evidence";
import type { ActionRecord } from "@/server/queries/actions";
import { ActionIcon } from "./action-icon";
import { Photo } from "./photo";
import { StatusPill } from "./status-pill";

export function ActionRow({
  action,
  showAuthor = false,
  showPhotos = false,
  showStatus = false,
  children,
}: {
  action: ActionRecord;
  showAuthor?: boolean;
  showPhotos?: boolean;
  showStatus?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] gap-x-4 px-5 py-4">
      <span className="mt-0.5 text-leaf">
        <ActionIcon type={action.type} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold">
          <Link href={`/actions/${action.id}`} className="hover:text-leaf hover:underline">
            {ACTION_TYPE_DETAILS[action.type].label}
          </Link>
          {showAuthor && <span className="font-normal text-muted"> by {action.authorName}</span>}
        </p>
        <p className="mt-0.5 max-w-[65ch] break-words">{action.description}</p>
        <p className="mt-1.5 text-sm text-muted">
          {action.locationName}, {formatDate(action.occurredOn)}, {action.participants}{" "}
          {action.participants === 1 ? "person" : "people"}
        </p>
      </div>
      <div className="flex flex-col items-end gap-2">
        {action.points !== null && (
          <span
            className="text-2xl heading text-leaf figures"
            aria-label={`${action.points} points`}
          >
            +{action.points}
          </span>
        )}
        {showStatus && <StatusPill status={action.needsPhotos ? "needsPhotos" : action.status} />}
        {children}
      </div>
      {showPhotos && action.photos.length > 0 && (
        <Link
          href={`/actions/${action.id}`}
          className="col-span-full mt-3 grid max-w-lg grid-cols-2 gap-1.5 sm:col-span-2 sm:col-start-2"
        >
          {action.photos.map((photo) => (
            <Photo
              key={photo.id}
              id={photo.id}
              size="thumbnail"
              alt={`${getPhotoLabel(action.type, photo.kind)}, ${action.locationName}`}
              className="aspect-4/3 w-full rounded-control bg-mist object-cover"
            />
          ))}
        </Link>
      )}
    </li>
  );
}
