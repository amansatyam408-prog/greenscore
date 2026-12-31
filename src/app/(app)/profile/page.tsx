import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { TierBadge } from "@/components/tier-badge";
import { buttonClass } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { PageHeader, Panel } from "@/components/ui/layout";
import { describeAuthError } from "@/lib/account";
import { isGoogleEnabled } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getTierProgress } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { getSignInMethods } from "@/server/queries/account";
import { getScore } from "@/server/queries/scores";
import { ConnectGoogleButton } from "./connect-google-button";
import { DeleteAccountForm } from "./delete-account-form";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const user = await requireUser();
  const [{ error }, points, signInMethods] = await Promise.all([
    searchParams,
    getScore(user.id),
    getSignInMethods(user.id),
  ]);
  const connectError = describeAuthError(error);
  const hasGoogle = signInMethods.includes("google");

  const details = [
    { label: "Email", value: user.email },
    { label: "Role", value: ROLE_LABELS[user.role as Role] },
    { label: "Points", value: points.toLocaleString("en-IN") },
    { label: "Tier", value: <TierBadge tier={getTierProgress(points).current} /> },
    {
      label: "Sign-in",
      value: [signInMethods.includes("credential") && "Password", hasGoogle && "Google"]
        .filter(Boolean)
        .join(" and "),
    },
    { label: "Joined", value: formatDate(user.createdAt) },
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid items-start gap-5 md:grid-cols-[1fr_18rem]">
        <div className="grid gap-5">
          {connectError && <FormMessage tone="error">{connectError}</FormMessage>}
          <Panel title="Your details" className="overflow-hidden">
            <ProfileForm name={user.name} city={user.city} isPublic={user.isPublic} />
          </Panel>
          <Panel title="Your data">
            <div className="grid gap-4 p-5">
              <p className="max-w-[60ch]">
                Download a copy of what GreenScore stores about you. The{" "}
                <Link href="/privacy" className="text-leaf underline">
                  privacy notice
                </Link>{" "}
                explains what it&apos;s used for.
              </p>
              <a
                href="/api/account/export"
                download
                className={buttonClass("outline", "justify-self-start")}
              >
                Download my data
              </a>
            </div>
            <div className="border-t border-line p-5">
              <DeleteAccountForm email={user.email} />
            </div>
          </Panel>
        </div>
        <Panel title="Account">
          <dl className="divide-y divide-line px-5">
            {details.map((detail) => (
              <div key={detail.label} className="py-3">
                <dt className="text-sm text-muted">{detail.label}</dt>
                <dd className="font-semibold break-words">{detail.value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-3 border-t border-line p-5">
            {isGoogleEnabled && !hasGoogle && <ConnectGoogleButton />}
            <SignOutButton className={buttonClass("outline", "w-full")} />
          </div>
        </Panel>
      </div>
    </>
  );
}
