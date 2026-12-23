import { Panel } from "@/components/ui/layout";
import { formatDateTime } from "@/lib/dates";
import { describeReason } from "@/lib/review";
import type { ActionDetails } from "@/server/queries/actions";

function Entry({ title, at, children }: { title: string; at: Date; children?: string | null }) {
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{formatDateTime(at)}</p>
      </div>
      {children && <p className="mt-1 max-w-[65ch] break-words whitespace-pre-line">{children}</p>}
    </li>
  );
}

function DecisionEntry({ decision }: { decision: ActionDetails["decisions"][number] }) {
  const { outcome, reason, isAppeal, reviewerName, note, createdAt } = decision;
  const result = outcome === "approved" ? "Approved" : "Rejected";
  const stage = isAppeal ? `${result} on appeal` : result;

  return (
    <Entry title={reviewerName ? `${stage} by ${reviewerName}` : stage} at={createdAt}>
      {[describeReason(reason), note].filter(Boolean).join("\n")}
    </Entry>
  );
}

/** Decisions and the appeal in the order they happened. */
export function ReviewHistory({ action }: { action: ActionDetails }) {
  const { decisions, appeal } = action;
  if (decisions.length === 0) return null;

  return (
    <Panel title="Review">
      <ol className="divide-y divide-line">
        {decisions
          .filter((decision) => !decision.isAppeal)
          .map((decision) => (
            <DecisionEntry key={decision.id} decision={decision} />
          ))}
        {appeal && (
          <Entry
            title={action.isOwner ? "You appealed" : `${action.authorName} appealed`}
            at={appeal.createdAt}
          >
            {appeal.message}
          </Entry>
        )}
        {decisions
          .filter((decision) => decision.isAppeal)
          .map((decision) => (
            <DecisionEntry key={decision.id} decision={decision} />
          ))}
      </ol>
      {action.isOwner && action.status === "appealed" && (
        <p className="border-t border-line px-5 py-3 text-muted">
          A different moderator will decide your appeal.
        </p>
      )}
    </Panel>
  );
}
