import type { Metadata } from "next";
import { SignOutButton } from "@/components/sign-out-button";
import { TierBadge } from "@/components/tier-badge";
import { buttonClass } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/layout";
import { formatDate } from "@/lib/dates";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getTierProgress } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { getScore } from "@/server/queries/scores";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const points = await getScore(user.id);

  const details = [
    { label: "Email", value: user.email },
    { label: "Role", value: ROLE_LABELS[user.role as Role] },
    { label: "Points", value: points.toLocaleString("en-IN") },
    { label: "Tier", value: <TierBadge tier={getTierProgress(points).current} /> },
    { label: "Joined", value: formatDate(user.createdAt) },
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid items-start gap-5 md:grid-cols-[1fr_18rem]">
        <Panel title="Your details" className="overflow-hidden">
          <ProfileForm name={user.name} city={user.city} isPublic={user.isPublic} />
        </Panel>
        <Panel title="Account">
          <dl className="divide-y divide-line px-5">
            {details.map((detail) => (
              <div key={detail.label} className="py-3">
                <dt className="text-sm text-muted">{detail.label}</dt>
                <dd className="font-semibold break-words">{detail.value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line p-5">
            <SignOutButton className={buttonClass("outline", "w-full")} />
          </div>
        </Panel>
      </div>
    </>
  );
}
