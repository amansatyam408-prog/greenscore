import type { Metadata, Route } from "next";
import Link from "next/link";
import { FilterLinks } from "@/components/filter-links";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { requireRole } from "@/lib/session";
import { getDecisionLog, type DecisionFilter } from "@/server/queries/reviews";
import { DecisionList } from "../decision-list";

export const metadata: Metadata = { title: "Decision log" };

const FILTERS: { value?: DecisionFilter; label: string }[] = [
  { label: "All" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "appeals", label: "Appeals" },
];

function logUrl(filter: DecisionFilter | undefined, page = 1): Route {
  const query = new URLSearchParams();
  if (filter) query.set("show", filter);
  if (page > 1) query.set("page", String(page));
  return `/admin/decisions${query.size > 0 ? `?${query}` : ""}` as Route;
}

export default async function DecisionLogPage({ searchParams }: PageProps<"/admin/decisions">) {
  await requireRole("admin");
  const { show, page: requestedPage } = await searchParams;
  const filter = FILTERS.find((option) => option.value && option.value === show)?.value;
  const page = Math.min(Math.max(Math.trunc(Number(requestedPage)) || 1, 1), 10_000);
  const { decisions, hasMore } = await getDecisionLog({ filter, page });

  return (
    <>
      <PageHeader
        title="Decision log"
        description="Every approval and rejection, with who made it. Entries can't be edited."
        action={
          <Link href="/admin" className={buttonClass("outline")}>
            Back to admin
          </Link>
        }
      />
      <div className="mb-5">
        <FilterLinks
          label="Show"
          options={FILTERS.map(({ value, label }) => ({
            label,
            href: logUrl(value),
            isActive: value === filter,
          }))}
        />
      </div>
      <Panel>
        {decisions.length > 0 ? (
          <DecisionList decisions={decisions} />
        ) : (
          <EmptyState title="No decisions here">
            <p>Moderator decisions are recorded as soon as they are made.</p>
          </EmptyState>
        )}
      </Panel>
      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="mt-4 flex justify-between">
          {page > 1 ? (
            <Link href={logUrl(filter, page - 1)} className={buttonClass("outline")}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link href={logUrl(filter, page + 1)} className={buttonClass("outline")}>
              Older
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
