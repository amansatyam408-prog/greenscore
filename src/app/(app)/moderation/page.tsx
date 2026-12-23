import type { Metadata } from "next";
import { ActionRow } from "@/components/action-row";
import { StatusPill } from "@/components/status-pill";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireRole } from "@/lib/session";
import { getPendingActions } from "@/server/queries/actions";

export const metadata: Metadata = { title: "Review queue" };

export default async function ModerationPage() {
  await requireRole("moderator");
  const actions = await getPendingActions();

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Oldest first. Approving and rejecting will open once actions include photos."
      />
      <Panel>
        {actions.length > 0 ? (
          <ul className="divide-y divide-line">
            {actions.map((action) => (
              <ActionRow key={action.id} action={action} showAuthor>
                <StatusPill status={action.status} />
              </ActionRow>
            ))}
          </ul>
        ) : (
          <EmptyState title="The queue is empty">
            <p>New actions will appear here as citizens submit them.</p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
