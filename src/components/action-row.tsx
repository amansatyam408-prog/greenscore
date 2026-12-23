import type { ReactNode } from "react";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatDate } from "@/lib/dates";
import type { ActionRecord } from "@/server/queries/actions";
import { ActionIcon } from "./action-icon";

export function ActionRow({
  action,
  showAuthor = false,
  children,
}: {
  action: ActionRecord;
  showAuthor?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] gap-x-4 px-5 py-4">
      <span className="mt-0.5 text-leaf">
        <ActionIcon type={action.type} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold">
          {ACTION_TYPE_DETAILS[action.type].label}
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
        {children}
      </div>
    </li>
  );
}
