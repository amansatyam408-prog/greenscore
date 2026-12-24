import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { RiskPill } from "@/components/risk-pill";
import { Panel } from "@/components/ui/layout";
import { DECISION_BLOCK_MESSAGES } from "@/lib/review";
import { calculatePoints } from "@/lib/scoring";
import type { ActionDetails } from "@/server/queries/actions";
import { DecisionForm } from "./decision-form";
import { RepeatChecksForm } from "./repeat-checks-form";

/** What staff see while an action is waiting for a decision. */
export function ReviewPanel({ action }: { action: ActionDetails }) {
  if (!action.review || action.review.block === "already_decided") return null;
  const { block, assessment } = action.review;
  const { flags, risk, isChecked } = assessment;
  const isAppeal = action.status === "appealed";

  return (
    <Panel
      title={isAppeal ? "Decide the appeal" : "Decide"}
      action={!action.needsPhotos && <RiskPill risk={risk} isChecked={isChecked} />}
    >
      {!isChecked && !action.needsPhotos && <RepeatChecksForm actionId={action.id} />}
      {flags.length > 0 && (
        <div className="flex gap-3 border-b border-line bg-marigold-soft px-5 py-4 text-marigold-ink">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Look closer</p>
            <ul className="mt-1 grid gap-1">
              {flags.map(({ message, relatedActionId }) => (
                <li key={message + relatedActionId}>
                  {message}{" "}
                  {relatedActionId && (
                    <Link
                      href={`/actions/${relatedActionId}`}
                      className="font-semibold whitespace-nowrap underline"
                    >
                      Compare
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm">
              Risk score {risk.score} of 100. These hints can be wrong, so trust what you see.
            </p>
          </div>
        </div>
      )}
      {block ? (
        <p className="p-5 text-muted">{DECISION_BLOCK_MESSAGES[block]}</p>
      ) : (
        <DecisionForm
          actionId={action.id}
          photoIds={action.photos.map((photo) => photo.id)}
          points={calculatePoints(action).total}
          attendeeCount={action.drive?.attendeeCount ?? 0}
          isAppeal={isAppeal}
        />
      )}
    </Panel>
  );
}
