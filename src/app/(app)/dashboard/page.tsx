import type { Metadata } from "next";
import Link from "next/link";
import { ActionIcon } from "@/components/action-icon";
import { ActionRow } from "@/components/action-row";
import { DriveRow } from "@/components/drive-row";
import { StatusPill } from "@/components/status-pill";
import { TierRuler } from "@/components/tier-ruler";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { formatDate } from "@/lib/dates";
import { ACTION_STATUSES } from "@/lib/review";
import { getTierProgress } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { getStatusCounts, getUserActions } from "@/server/queries/actions";
import { getOpenDrives } from "@/server/queries/drives";
import { getAppealableActions } from "@/server/queries/reviews";
import { getPointsByType, getScore } from "@/server/queries/scores";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [points, counts, pointsByType, actions, appealable, drives] = await Promise.all([
    getScore(user.id),
    getStatusCounts(user.id),
    getPointsByType(user.id),
    getUserActions(user.id),
    getAppealableActions(user.id),
    getOpenDrives(user.id),
  ]);
  const recentActions = actions.slice(0, 5);
  const incomplete = actions.filter((action) => action.needsPhotos);
  const { current, next, pointsToNext } = getTierProgress(points);

  return (
    <>
      <PageHeader title={`Namaste, ${user.name.split(" ")[0]}`} />

      {incomplete[0] && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-control bg-marigold-soft px-4 py-3 text-marigold-ink">
          {incomplete.length === 1
            ? `${incomplete[0].locationName} needs photos before it can be reviewed.`
            : `${incomplete.length} actions need photos before they can be reviewed.`}
          <Link
            href={incomplete.length === 1 ? `/actions/${incomplete[0].id}` : "/actions"}
            className="font-semibold underline"
          >
            Add photos
          </Link>
        </p>
      )}

      {appealable.map((action) => (
        <p
          key={action.id}
          className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-control bg-clay-soft px-4 py-3 text-clay"
        >
          {action.locationName} was rejected. You can appeal until {formatDate(action.deadline)}.
          <Link href={`/actions/${action.id}`} className="font-semibold underline">
            See why
          </Link>
        </p>
      ))}

      <Panel className="p-5 sm:p-7">
        <div className="grid items-center gap-x-12 gap-y-6 md:grid-cols-[auto_1fr]">
          <div>
            <p className="text-muted">Your GreenScore</p>
            <p className="text-8xl leading-none heading text-leaf figures">
              {points.toLocaleString("en-IN")}
            </p>
          </div>
          <div>
            <p className="mb-5 text-lg">
              {next ? (
                <>
                  <strong>{pointsToNext.toLocaleString("en-IN")} points</strong> to reach{" "}
                  {next.name}
                </>
              ) : (
                <>You&apos;ve reached {current.name}, the highest tier</>
              )}
            </p>
            <TierRuler points={points} />
          </div>
        </div>
      </Panel>

      {drives.length > 0 && (
        <Panel
          title="Your drives"
          className="mt-5"
          action={
            <Link href="/drives?view=mine" className="font-semibold text-leaf hover:underline">
              See all
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {drives.map((drive) => (
              <DriveRow key={drive.id} drive={drive} />
            ))}
          </ul>
        </Panel>
      )}

      <div className="mt-5 grid items-start gap-5 md:grid-cols-[1fr_18rem]">
        <Panel
          title="Recent actions"
          action={
            <Link href="/actions" className="font-semibold text-leaf hover:underline">
              See all
            </Link>
          }
        >
          {recentActions.length > 0 ? (
            <ul className="divide-y divide-line">
              {recentActions.map((action) => (
                <ActionRow
                  key={action.id}
                  action={action}
                  showAuthor={action.authorId !== user.id}
                  showStatus
                />
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing logged yet">
              <p>Did you clean, plant or sort something in the last 30 days? Add it here.</p>
              <Link href="/actions/new" className={buttonClass("primary", "mt-5")}>
                Log an action
              </Link>
            </EmptyState>
          )}
        </Panel>

        <div className="grid gap-5">
          <Panel title="Review status">
            <dl className="divide-y divide-line px-5">
              {ACTION_STATUSES.filter((status) => status !== "appealed" || counts.appealed > 0).map(
                (status) => (
                  <div key={status} className="flex items-center justify-between py-3">
                    <dt>
                      <StatusPill status={status} />
                    </dt>
                    <dd className="text-2xl heading figures">{counts[status]}</dd>
                  </div>
                ),
              )}
            </dl>
          </Panel>

          {pointsByType.length > 0 && (
            <Panel title="Where your points come from">
              <ul className="divide-y divide-line px-5">
                {pointsByType.map((row) => (
                  <li key={row.type} className="flex items-center gap-3 py-3">
                    <span className="text-leaf">
                      <ActionIcon type={row.type} />
                    </span>
                    <span className="flex-1">{ACTION_TYPE_DETAILS[row.type].label}</span>
                    <span className="font-bold figures">{row.points}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
