import type { Metadata } from "next";
import { ActionRow } from "@/components/action-row";
import { FilterLinks } from "@/components/filter-links";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS, ACTION_TYPES } from "@/lib/action-types";
import { requireUser } from "@/lib/session";
import { getPublicFeed } from "@/server/queries/actions";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  await requireUser();
  const { type: requestedType } = await searchParams;
  const type = ACTION_TYPES.find((option) => option === requestedType);
  const actions = await getPublicFeed({ type });

  return (
    <>
      <PageHeader
        title="Community feed"
        description="Approved actions from everyone on GreenScore."
      />
      <FilterLinks
        label="Filter by action"
        options={[
          { label: "All", href: "/feed", isActive: !type },
          ...ACTION_TYPES.map((option) => ({
            label: ACTION_TYPE_DETAILS[option].label,
            href: `/feed?type=${option}` as const,
            isActive: option === type,
          })),
        ]}
      />
      <Panel>
        {actions.length > 0 ? (
          <ul className="divide-y divide-line">
            {actions.map((action) => (
              <ActionRow key={action.id} action={action} showAuthor />
            ))}
          </ul>
        ) : (
          <EmptyState title="No approved actions here yet">
            <p>Actions appear once a moderator approves them.</p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
