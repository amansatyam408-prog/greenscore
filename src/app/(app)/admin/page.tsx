import type { Metadata } from "next";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { formatDate } from "@/lib/dates";
import { requireRole } from "@/lib/session";
import { getStatusCounts } from "@/server/queries/actions";
import {
  getPlatformTotals,
  getRecentAuditEntries,
  searchUsers,
  type AuditEntry,
} from "@/server/queries/admin";
import { getDecisionLog } from "@/server/queries/reviews";
import { DecisionList } from "./decision-list";
import { RoleForm } from "./role-form";

export const metadata: Metadata = { title: "Admin" };

function describeChange({ event, details, subjectName }: AuditEntry): string {
  switch (event) {
    case "role_changed":
      return `changed ${subjectName ?? "a deleted user"} from ${details.from} to ${details.to}`;
    case "drive_cancelled":
      return `cancelled the drive "${details.title}": ${details.reason}`;
    case "action_removed":
      return `removed "${details.title}": ${details.reason}`;
    case "reward_added":
      return `added the reward "${details.title}"`;
    case "reward_hidden":
      return `hid the reward "${details.title}"`;
    case "reward_shown":
      return `showed the reward "${details.title}" again`;
    case "reward_used":
      return `marked a claim of "${details.title}" as used`;
  }
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const admin = await requireRole("admin");
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";

  const [totals, counts, users, auditEntries, { decisions }] = await Promise.all([
    getPlatformTotals(),
    getStatusCounts(),
    searchUsers(search),
    getRecentAuditEntries(),
    getDecisionLog({ pageSize: 5 }),
  ]);

  const figures = [
    { label: "People", value: totals.users },
    { label: "Approved actions", value: counts.approved },
    { label: "Waiting for a decision", value: counts.pending + counts.appealed },
    { label: "Points awarded", value: totals.points },
  ];

  return (
    <>
      <PageHeader
        title="Admin"
        action={
          <Link href="/admin/rewards" className={buttonClass("outline")}>
            Manage rewards
          </Link>
        }
      />

      <dl className="mb-5 grid grid-cols-2 rounded-panel border border-line bg-surface sm:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col-reverse justify-end p-5">
            <dt className="text-sm text-muted">{figure.label}</dt>
            <dd className="text-4xl heading figures">{figure.value.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>

      <Panel
        title="Latest decisions"
        className="mb-5"
        action={
          <Link href="/admin/decisions" className="font-semibold text-leaf hover:underline">
            See all
          </Link>
        }
      >
        {decisions.length > 0 ? (
          <DecisionList decisions={decisions} />
        ) : (
          <EmptyState title="No decisions yet">
            <p>Approvals and rejections are recorded here with who made them.</p>
          </EmptyState>
        )}
      </Panel>

      <Panel title="People">
        <form className="flex gap-2 border-b border-line p-4" role="search">
          <input
            type="search"
            name="q"
            defaultValue={search}
            aria-label="Search by name or email"
            placeholder="Search by name or email"
            className={inputClass}
          />
          <Button variant="outline">Search</Button>
        </form>
        {users.length > 0 ? (
          <ul className="divide-y divide-line">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {user.name}
                    {user.id === admin.id && <span className="font-normal text-muted"> (you)</span>}
                  </p>
                  <p className="text-sm break-words text-muted">
                    {user.email}
                    {user.city && `, ${user.city}`}
                  </p>
                </div>
                <RoleForm
                  key={user.role}
                  userId={user.id}
                  userName={user.name}
                  role={user.role}
                  isSelf={user.id === admin.id}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No matches">
            <p>Nobody has &quot;{search}&quot; in their name or email.</p>
          </EmptyState>
        )}
      </Panel>

      <Panel title="Staff changes" className="mt-5">
        {auditEntries.length > 0 ? (
          <ul className="divide-y divide-line">
            {auditEntries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-x-4 px-5 py-3">
                <span>
                  <strong>{entry.actorName ?? "Deleted user"}</strong> {describeChange(entry)}
                </span>
                <span className="text-muted">{formatDate(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No changes yet">
            <p>
              Changes to roles, drives, rewards and removed actions are recorded here with who made
              them.
            </p>
          </EmptyState>
        )}
      </Panel>
    </>
  );
}
