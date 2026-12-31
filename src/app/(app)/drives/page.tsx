import type { Metadata, Route } from "next";
import Link from "next/link";
import { DriveRow } from "@/components/drive-row";
import { FilterLinks } from "@/components/filter-links";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireUser } from "@/lib/session";
import { getDriveCities, getDrives, type DriveView } from "@/server/queries/drives";

export const metadata: Metadata = { title: "Drives" };

const VIEWS: Record<DriveView, { label: string; emptyTitle: string; emptyText: string }> = {
  upcoming: {
    label: "Coming up",
    emptyTitle: "No drives planned",
    emptyText: "Plan one, share the link and see who joins.",
  },
  mine: {
    label: "Yours",
    emptyTitle: "You haven't joined a drive yet",
    emptyText: "Drives you plan or join will be listed here.",
  },
  past: {
    label: "Past",
    emptyTitle: "No drives have happened yet",
    emptyText: "Finished drives will be listed here.",
  },
};

export default async function DrivesPage({ searchParams }: PageProps<"/drives">) {
  const user = await requireUser();
  const [params, cities] = await Promise.all([searchParams, getDriveCities()]);
  const view = (["mine", "past"] as const).find((option) => option === params.view) ?? "upcoming";
  const city = view === "upcoming" ? cities.find((option) => option === params.city) : undefined;
  const drives = await getDrives(view, user.id, city);
  const { emptyTitle, emptyText } = VIEWS[view];

  return (
    <>
      <PageHeader
        title="Community drives"
        description="Work together at a fixed time and place. The organiser logs it once, and everyone who came gets the points."
        action={
          <Link href="/drives/new" className={buttonClass()}>
            Plan a drive
          </Link>
        }
      />
      <div className="mb-5">
        <FilterLinks
          label="Which drives"
          options={(Object.keys(VIEWS) as DriveView[]).map((option) => ({
            label: VIEWS[option].label,
            href: (option === "upcoming" ? "/drives" : `/drives?view=${option}`) as Route,
            isActive: option === view,
          }))}
        />
      </div>
      {view === "upcoming" && cities.length > 1 && (
        <div className="mb-5">
          <FilterLinks
            label="Filter by city"
            options={[
              { label: "All cities", href: "/drives", isActive: !city },
              ...cities.map((option) => ({
                label: option,
                href: `/drives?city=${encodeURIComponent(option)}` as const,
                isActive: option === city,
              })),
            ]}
          />
        </div>
      )}
      <Panel>
        {drives.length > 0 ? (
          <ul className="divide-y divide-line">
            {drives.map((drive) => (
              <DriveRow key={drive.id} drive={drive} />
            ))}
          </ul>
        ) : (
          <EmptyState title={emptyTitle}>
            <p>{emptyText}</p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
