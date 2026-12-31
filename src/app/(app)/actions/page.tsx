import type { Metadata } from "next";
import Link from "next/link";
import { ActionRow } from "@/components/action-row";
import { buttonClass } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireUser } from "@/lib/session";
import { getUserActions } from "@/server/queries/actions";
import { WithdrawButton } from "./withdraw-button";

export const metadata: Metadata = { title: "My actions" };

export default async function MyActionsPage({ searchParams }: PageProps<"/actions">) {
  const user = await requireUser();
  const [actions, { withdrawn }] = await Promise.all([getUserActions(user.id), searchParams]);

  return (
    <>
      <PageHeader
        title="My actions"
        description="Your work, and drives you took part in. You can withdraw an action while it's pending."
        action={
          <Link href="/actions/new" className={buttonClass()}>
            Log an action
          </Link>
        }
      />
      {withdrawn && (
        <div className="mb-5">
          <FormMessage tone="success">Action withdrawn. Its photos were deleted too.</FormMessage>
        </div>
      )}
      <Panel>
        {actions.length > 0 ? (
          <ul className="divide-y divide-line">
            {actions.map((action) => (
              <ActionRow
                key={action.id}
                action={action}
                showAuthor={action.authorId !== user.id}
                showStatus
              >
                {action.status === "pending" && <WithdrawButton actionId={action.id} />}
              </ActionRow>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing logged yet">
            <p>Your actions and their review status will be listed here.</p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
