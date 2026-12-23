import Link from "next/link";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatDateTime } from "@/lib/dates";
import { describeReason } from "@/lib/review";
import type { DecisionLogEntry } from "@/server/queries/reviews";

export function DecisionList({ decisions }: { decisions: DecisionLogEntry[] }) {
  return (
    <ul className="divide-y divide-line">
      {decisions.map((decision) => (
        <li key={decision.id} className="px-5 py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="min-w-0">
              <strong>{decision.reviewerName ?? "Deleted user"}</strong>{" "}
              <span className={decision.outcome === "approved" ? "text-leaf" : "text-clay"}>
                {decision.outcome}
              </span>{" "}
              <Link
                href={`/actions/${decision.actionId}`}
                className="font-semibold hover:text-leaf hover:underline"
              >
                {ACTION_TYPE_DETAILS[decision.actionType].label}, {decision.locationName}
              </Link>{" "}
              by {decision.authorName}
              {decision.isAppeal && ", on appeal"}
            </p>
            <p className="text-sm text-muted">{formatDateTime(decision.createdAt)}</p>
          </div>
          {(decision.reason || decision.note) && (
            <p className="mt-1 max-w-[65ch] text-sm break-words whitespace-pre-line text-muted">
              {[describeReason(decision.reason), decision.note].filter(Boolean).join(" ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
