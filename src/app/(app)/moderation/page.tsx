import type { Metadata } from "next";
import { ActionRow } from "@/components/action-row";
import { FilterLinks } from "@/components/filter-links";
import { RiskPill } from "@/components/risk-pill";
import { FormMessage } from "@/components/ui/field";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireRole } from "@/lib/session";
import { getReviewQueue, type QueueView } from "@/server/queries/reviews";

export const metadata: Metadata = { title: "Review queue" };

const plural = (count: number) => (count === 1 ? "action is" : "actions are");

export default async function ModerationPage({ searchParams }: PageProps<"/moderation">) {
  const reviewer = await requireRole("moderator");
  const { view: requestedView, decided } = await searchParams;
  const view: QueueView = requestedView === "appeals" ? "appeals" : "new";
  const queue = await getReviewQueue(view, reviewer.id);

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Oldest first. Open an action to see its photos and position, then decide."
      />
      {(decided === "approved" || decided === "rejected") && (
        <div className="mb-5">
          <FormMessage tone="success">
            {decided === "approved"
              ? "Action approved. The points have been added."
              : "Action rejected. The citizen can see your reason."}
          </FormMessage>
        </div>
      )}
      <div className="mb-5">
        <FilterLinks
          label="Queue"
          options={[
            {
              label: `New (${queue.newCount})`,
              href: "/moderation",
              isActive: view === "new",
            },
            {
              label: `Appeals (${queue.appealCount})`,
              href: "/moderation?view=appeals",
              isActive: view === "appeals",
            },
          ]}
        />
      </div>
      <Panel>
        {queue.actions.length > 0 ? (
          <ul className="divide-y divide-line">
            {queue.actions.map((action) => (
              <ActionRow key={action.id} action={action} showAuthor showPhotos>
                <RiskPill {...action.assessment} />
              </ActionRow>
            ))}
          </ul>
        ) : (
          <EmptyState title={view === "new" ? "The queue is empty" : "No appeals to decide"}>
            <p>
              {view === "new"
                ? "New actions will appear here as citizens submit them."
                : "Rejected actions appear here when the citizen asks for a second look."}
            </p>
          </EmptyState>
        )}
      </Panel>
      <div className="mt-4 grid gap-1 text-muted">
        {view === "new" && queue.incompleteCount > 0 && (
          <p>
            {queue.incompleteCount} more {plural(queue.incompleteCount)} waiting for the citizen to
            add photos.
          </p>
        )}
        {queue.heldBackCount > 0 && (
          <p>
            {queue.heldBackCount} more {plural(queue.heldBackCount)} waiting for another moderator,
            because you {view === "new" ? "logged or took part in" : "logged, joined or rejected"}{" "}
            {queue.heldBackCount === 1 ? "it" : "them"}.
          </p>
        )}
      </div>
    </>
  );
}
