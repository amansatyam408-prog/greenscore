import type { Metadata } from "next";
import Link from "next/link";
import { FormMessage } from "@/components/ui/field";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { ACTION_TYPE_DETAILS } from "@/lib/action-types";
import { describeCertificate } from "@/lib/certificates";
import { formatDate } from "@/lib/dates";
import { TIERS } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { getActionsWithoutCertificate, getCertificates } from "@/server/queries/certificates";
import { getScore } from "@/server/queries/scores";
import { CreateForm } from "./create-form";

export const metadata: Metadata = { title: "Certificates" };

export default async function CertificatesPage({ searchParams }: PageProps<"/certificates">) {
  const user = await requireUser();
  const [certificates, actions, points, { deleted }] = await Promise.all([
    getCertificates(user.id),
    getActionsWithoutCertificate(user.id),
    getScore(user.id),
    searchParams,
  ]);
  // Everyone starts at Silver, but there is nothing to certify before the first points.
  const tiers = TIERS.filter(
    (tier) =>
      points > 0 &&
      points >= tier.minPoints &&
      !certificates.some((certificate) => certificate.tier === tier.id),
  );
  const available = [
    ...tiers.toReversed().map((tier) => ({
      key: tier.id,
      name: "tier" as const,
      value: tier.id,
      title: `${tier.name} tier`,
      detail: `${points.toLocaleString("en-IN")} points so far`,
    })),
    ...actions.map((action) => ({
      key: action.id,
      name: "actionId" as const,
      value: action.id,
      title: `${ACTION_TYPE_DETAILS[action.type].label}, ${action.locationName}`,
      detail: `${formatDate(action.occurredOn)}, ${action.points} points`,
    })),
  ];

  return (
    <>
      <PageHeader
        title="Certificates"
        description="For approved work and the tiers you reach. Each has a QR code, so anyone you show it to can check that it's real."
      />
      {deleted && (
        <div className="mb-5">
          <FormMessage tone="success">
            Certificate deleted. Its QR code doesn&apos;t work any more.
          </FormMessage>
        </div>
      )}

      {certificates.length > 0 && (
        <Panel title="Yours" className="mb-5">
          <ul className="divide-y divide-line">
            {certificates.map((certificate) => (
              <li
                key={certificate.id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4"
              >
                <div className="min-w-0">
                  <Link
                    href={`/certificates/${certificate.id}`}
                    className="font-semibold break-words hover:text-leaf hover:underline"
                  >
                    {describeCertificate(certificate).title}
                  </Link>
                  <p className="text-sm text-muted">Issued {formatDate(certificate.createdAt)}</p>
                </div>
                <span className="text-muted figures">{certificate.code}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {available.length > 0 ? (
        <Panel title="Ready to make">
          <p className="border-b border-line px-5 py-3.5 text-muted">
            It will show the name <strong className="text-ink">{user.name}</strong>. To use another
            name,{" "}
            <Link href="/profile" className="font-semibold text-leaf underline">
              change it in your profile
            </Link>{" "}
            first.
          </p>
          <ul className="divide-y divide-line">
            {available.map((item) => (
              <li
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold break-words">{item.title}</p>
                  <p className="text-sm text-muted">{item.detail}</p>
                </div>
                <CreateForm name={item.name} value={item.value} title={item.title} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        certificates.length === 0 && (
          <Panel>
            <EmptyState title="Nothing to certify yet">
              <p>Once a moderator approves an action, you can make a certificate for it here.</p>
            </EmptyState>
          </Panel>
        )
      )}
    </>
  );
}
