import type { Metadata, Route } from "next";
import Link from "next/link";
import { FilterLinks } from "@/components/filter-links";
import { TierBadge } from "@/components/tier-badge";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { getTierProgress } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import {
  getLeaderboard,
  getLeaderboardCities,
  type LeaderboardPeriod,
} from "@/server/queries/scores";

export const metadata: Metadata = { title: "Leaderboard" };

function leaderboardUrl(period: LeaderboardPeriod, city?: string): Route {
  const query = new URLSearchParams();
  if (period === "month") query.set("period", "month");
  if (city) query.set("city", city);
  return (query.size > 0 ? `/leaderboard?${query}` : "/leaderboard") as Route;
}

export default async function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  const user = await requireUser();
  const [cities, params] = await Promise.all([getLeaderboardCities(), searchParams]);
  const city = cities.find((option) => option === params.city);
  const period: LeaderboardPeriod = params.period === "month" ? "month" : "all";
  const rows = await getLeaderboard({ city, period, viewerId: user.id });

  return (
    <>
      <PageHeader
        title="Leaderboard"
        description="Ranked by points from approved actions."
        action={
          <FilterLinks
            label="Period"
            options={[
              { label: "All time", href: leaderboardUrl("all", city), isActive: period === "all" },
              {
                label: "This month",
                href: leaderboardUrl("month", city),
                isActive: period === "month",
              },
            ]}
          />
        }
      />
      {!user.isPublic && (
        <p className="mb-5 rounded-control bg-marigold-soft px-4 py-3 text-marigold-ink">
          Your profile is private, so you aren&apos;t listed.{" "}
          <Link href="/profile" className="font-semibold underline">
            Change this in your profile
          </Link>
        </p>
      )}
      {cities.length > 1 && (
        <div className="mb-5">
          <FilterLinks
            label="Filter by city"
            options={[
              { label: "All cities", href: leaderboardUrl(period), isActive: !city },
              ...cities.map((option) => ({
                label: option,
                href: leaderboardUrl(period, option),
                isActive: option === city,
              })),
            ]}
          />
        </div>
      )}
      <Panel>
        {rows.length > 0 ? (
          <table className="w-full text-left">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th scope="col" className="w-16 py-3 pl-5 font-medium">
                  Rank
                </th>
                <th scope="col" className="py-3 pr-3 font-medium">
                  Citizen
                </th>
                <th scope="col" className="hidden py-3 pr-3 font-medium sm:table-cell">
                  Tier
                </th>
                <th scope="col" className="hidden py-3 pr-3 text-right font-medium sm:table-cell">
                  Actions
                </th>
                <th scope="col" className="py-3 pr-5 text-right font-medium">
                  Points
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  className={`${row.id === user.id ? "bg-leaf-soft" : ""} ${
                    // The viewer's own row can follow after a gap.
                    row.position > index + 1 ? "border-t-4 border-double" : ""
                  }`}
                >
                  <td className="py-3.5 pl-5 text-2xl heading figures">{row.rank}</td>
                  <td className="py-3.5 pr-3">
                    <span className="font-semibold">{row.name}</span>
                    {row.id === user.id && <span className="text-muted"> (you)</span>}
                    <span className="block text-sm text-muted">{row.city}</span>
                  </td>
                  <td className="hidden pr-3 sm:table-cell">
                    <TierBadge tier={getTierProgress(row.totalPoints).current} />
                  </td>
                  <td className="hidden pr-3 text-right figures sm:table-cell">{row.actions}</td>
                  <td className="pr-5 text-right text-2xl heading text-leaf figures">
                    {row.points.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title={period === "month" ? "No points yet this month" : "Nobody is ranked yet"}
          >
            <p>The next approved action will show up here.</p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
