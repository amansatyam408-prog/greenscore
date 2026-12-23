import type { Metadata, Route } from "next";
import { ActionRow } from "@/components/action-row";
import { FilterLinks } from "@/components/filter-links";
import { ActionMap } from "@/components/map/action-map";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS, ACTION_TYPES, type ActionType } from "@/lib/action-types";
import { requireUser } from "@/lib/session";
import { getMapPoints, getPublicFeed } from "@/server/queries/actions";

export const metadata: Metadata = { title: "Feed" };

type View = "list" | "map";

function feedUrl(view: View, type?: ActionType): Route {
  const query = new URLSearchParams();
  if (view === "map") query.set("view", "map");
  if (type) query.set("type", type);
  return (query.size > 0 ? `/feed?${query}` : "/feed") as Route;
}

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  await requireUser();
  const params = await searchParams;
  const type = ACTION_TYPES.find((option) => option === params.type);
  const view: View = params.view === "map" ? "map" : "list";

  return (
    <>
      <PageHeader
        title="Community feed"
        description="Approved actions from everyone on GreenScore."
        action={
          <FilterLinks
            label="View"
            options={[
              { label: "List", href: feedUrl("list", type), isActive: view === "list" },
              { label: "Map", href: feedUrl("map", type), isActive: view === "map" },
            ]}
          />
        }
      />
      <div className="mb-5">
        <FilterLinks
          label="Filter by action"
          options={[
            { label: "All", href: feedUrl(view), isActive: !type },
            ...ACTION_TYPES.map((option) => ({
              label: ACTION_TYPE_DETAILS[option].label,
              href: feedUrl(view, option),
              isActive: option === type,
            })),
          ]}
        />
      </div>
      {view === "map" ? <FeedMap type={type} /> : <FeedList type={type} />}
    </>
  );
}

const nothingHere = (
  <Panel>
    <EmptyState title="No approved actions here yet">
      <p>Actions appear once a moderator approves them.</p>
    </EmptyState>
  </Panel>
);

async function FeedList({ type }: { type?: ActionType }) {
  const actions = await getPublicFeed({ type });
  if (actions.length === 0) return nothingHere;

  return (
    <Panel>
      <ul className="divide-y divide-line">
        {actions.map((action) => (
          <ActionRow key={action.id} action={action} showAuthor showPhotos />
        ))}
      </ul>
    </Panel>
  );
}

async function FeedMap({ type }: { type?: ActionType }) {
  const points = await getMapPoints(type);
  if (points.length === 0) return nothingHere;

  return (
    <>
      <ActionMap
        points={points}
        label={`Map of ${points.length} approved actions`}
        linkToActions
        className="h-[60dvh] min-h-80"
      />
      <p className="mt-2 text-sm text-muted">
        Select a pin to open the action, or a number to see the actions there. Positions are
        approximate.
      </p>
    </>
  );
}
