import type { Metadata } from "next";
import { ActionRow } from "@/components/action-row";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireRole } from "@/lib/session";
import { getReviewQueue } from "@/server/queries/actions";

export const metadata: Metadata = { title: "Review queue" };

export default async function ModerationPage() {
  await requireRole("moderator");
  const { actions, incompleteCount } = await getReviewQueue();

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Oldest first. Open an action to see its photos and position. Approving and rejecting isn't available yet."
      />
      <Panel>
        {actions.length > 0 ? (
          <ul className="divide-y divide-line">
            {actions.map((action) => (
              <ActionRow key={action.id} action={action} showAuthor showPhotos />
            ))}
          </ul>
        ) : (
          <EmptyState title="The queue is empty">
            <p>New actions will appear here as citizens submit them.</p>
          </EmptyState>
        )}
      </Panel>
      {incompleteCount > 0 && (
        <p className="mt-4 text-muted">
          {incompleteCount} more {incompleteCount === 1 ? "action is" : "actions are"} waiting for
          the citizen to add photos.
        </p>
      )}
    </>
  );
}
