import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/ui/layout";
import { DECISION_BLOCK_MESSAGES } from "@/lib/review";
import { calculatePoints } from "@/lib/scoring";
import type { ActionDetails } from "@/server/queries/actions";
import { DecisionForm } from "./decision-form";

/** What staff see while an action is waiting for a decision. */
export function ReviewPanel({ action }: { action: ActionDetails }) {
  if (!action.review || action.review.block === "already_decided") return null;
  const { block, flags, reusedPhotos } = action.review;
  const isAppeal = action.status === "appealed";

  return (
    <Panel title={isAppeal ? "Decide the appeal" : "Decide"}>
      {(flags.length > 0 || reusedPhotos.length > 0) && (
        <div className="flex gap-3 border-b border-line bg-marigold-soft px-5 py-4 text-marigold-ink">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Look closer</p>
            <ul className="mt-1 grid gap-1">
              {flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
              {reusedPhotos.map((reuse) => (
                <li key={reuse.kind + reuse.actionId}>
                  The {reuse.kind} photo is also used in{" "}
                  <Link href={`/actions/${reuse.actionId}`} className="font-semibold underline">
                    another action
                  </Link>
                  .
                </li>
              ))}
            </ul>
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
          isAppeal={isAppeal}
        />
      )}
    </Panel>
  );
}
