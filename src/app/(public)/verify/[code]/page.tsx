import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { describeCertificate } from "@/lib/certificates";
import { normalizeCode } from "@/lib/codes";
import { formatDate, formatDateTime } from "@/lib/dates";
import { hasRole, type Role } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { findByCode } from "@/server/queries/certificates";
import { CodeForm } from "../code-form";
import { UseForm } from "./use-form";

/** These pages show names, so they stay out of search engines. */
export const metadata: Metadata = { title: "Check a certificate", robots: { index: false } };

type Found = NonNullable<Awaited<ReturnType<typeof findByCode>>>;

export default async function VerifyCodePage({ params }: PageProps<"/verify/[code]">) {
  const { code: typed } = await params;
  const code = normalizeCode(decodeURIComponent(typed));
  if (!code) redirect(`/verify?code=${encodeURIComponent(typed)}`);
  const found = await findByCode(code);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-8 lg:py-16">
      {!found && (
        <Result icon={CircleX} tone="bad" title="No certificate has this code">
          <p className="p-5 sm:p-7">
            Check <strong className="figures">{code}</strong> against the original. If it matches,
            the certificate was deleted by its owner or never came from GreenScore.
          </p>
        </Result>
      )}
      {found?.kind === "certificate" && <CertificateResult {...found} />}
      {found?.kind === "reward" && <RewardResult {...found} />}

      <h2 className="mt-14 text-2xl heading">Check another code</h2>
      <CodeForm />
    </div>
  );
}

const tones = {
  good: "bg-leaf-soft text-leaf-deep",
  warning: "bg-marigold-soft text-marigold-ink",
  bad: "bg-clay-soft text-clay",
};

function Result({
  icon: Icon,
  tone,
  title,
  children,
}: {
  icon: LucideIcon;
  tone: keyof typeof tones;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-panel border border-line bg-surface">
      <div className={`flex items-center gap-3 px-5 py-4 sm:px-7 ${tones[tone]}`}>
        <Icon className="size-8 shrink-0" aria-hidden="true" />
        <h1 className="text-2xl heading sm:text-3xl">{title}</h1>
      </div>
      {children}
    </section>
  );
}

function Facts({ facts }: { facts: { label: string; value: string }[] }) {
  return (
    <dl className="mt-6 divide-y divide-line border-y border-line">
      {facts.map((fact) => (
        <div key={fact.label} className="flex justify-between gap-6 py-3">
          <dt className="text-muted">{fact.label}</dt>
          <dd className="text-right font-semibold break-words figures">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CertificateResult({ certificate }: Extract<Found, { kind: "certificate" }>) {
  const { title, facts } = describeCertificate(certificate);

  return (
    <Result icon={CircleCheck} tone="good" title="This certificate is real">
      <div className="p-5 sm:p-7">
        <p className="text-4xl heading break-words">{certificate.holderName}</p>
        <p className="mt-2 text-xl font-semibold break-words">{title}</p>
        <Facts facts={[...facts, { label: "Code", value: certificate.code }]} />
        <p className="mt-5 max-w-[60ch] text-muted">
          Make sure the details match the copy you were given. GreenScore moderators reviewed photos
          of the work. The name comes from the person&apos;s account and wasn&apos;t checked against
          an ID.
        </p>
      </div>
    </Result>
  );
}

async function RewardResult({ claim }: Extract<Found, { kind: "reward" }>) {
  const viewer = await getCurrentUser();
  const isStaff = viewer !== null && hasRole(viewer.role as Role, "moderator");
  const result = claim.usedAt
    ? { icon: CircleX, tone: "bad" as const, title: "This reward was already used" }
    : claim.isSample
      ? { icon: TriangleAlert, tone: "warning" as const, title: "This is a sample reward" }
      : { icon: CircleCheck, tone: "good" as const, title: "This reward can be used" };

  return (
    <Result {...result}>
      <div className="p-5 sm:p-7">
        <p className="text-4xl heading break-words">{claim.title}</p>
        <p className="mt-2 break-words">{claim.description}</p>
        <Facts
          facts={[
            { label: "Claimed by", value: claim.holderName },
            { label: "Claimed on", value: formatDate(claim.createdAt) },
            ...(claim.isSample ? [] : [{ label: "Given by", value: claim.partner }]),
            ...(claim.usedAt ? [{ label: "Used", value: formatDateTime(claim.usedAt) }] : []),
            { label: "Code", value: claim.code },
          ]}
        />
        {claim.isSample && (
          <p className="mt-5 max-w-[60ch] text-muted">
            It shows how rewards will work. No partner has agreed to give it, so it has no value.
          </p>
        )}
        {isStaff && !claim.usedAt && !claim.isSample && <UseForm code={claim.code} />}
      </div>
    </Result>
  );
}
