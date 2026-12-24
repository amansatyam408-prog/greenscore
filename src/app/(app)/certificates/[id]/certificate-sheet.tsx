import { QrCode } from "@/components/qr-code";
import { tierColors } from "@/components/tier-badge";
import { describeCertificate } from "@/lib/certificates";
import type { CertificateRecord } from "@/server/queries/certificates";

/** Fills one landscape A4 page when printed. On a phone the two parts are stacked. */
export function CertificateSheet({
  certificate,
  verifyUrl,
}: {
  certificate: CertificateRecord;
  verifyUrl: string;
}) {
  const { title, facts } = describeCertificate(certificate);

  return (
    <article className="overflow-hidden rounded-panel border border-line bg-surface [print-color-adjust:exact] md:grid md:aspect-297/210 md:grid-cols-[1fr_15rem] print:grid print:h-[209.8mm] print:w-[297mm] print:grid-cols-[1fr_70mm] print:rounded-none print:border-0">
      <div className="flex flex-col p-6 sm:p-10 print:p-[16mm]">
        <p className="text-xl font-semibold text-leaf print:text-2xl">Certificate of civic work</p>
        <div className="my-auto py-10">
          <p className="text-5xl heading break-words sm:text-6xl print:text-7xl">
            {certificate.holderName}
          </p>
          <p className="mt-5 flex items-baseline gap-3 text-2xl font-semibold print:text-3xl">
            {certificate.tier && (
              <span
                className={`size-4 shrink-0 rotate-45 rounded-[2px] ${tierColors[certificate.tier]}`}
                aria-hidden="true"
              />
            )}
            <span className="min-w-0 break-words">{title}</span>
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-3 border-t-2 border-ink pt-4">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-sm text-muted">{fact.label}</dt>
              <dd className="text-xl font-bold figures">{fact.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 max-w-[70ch] text-sm text-muted">
          GreenScore moderators approved this work after reviewing photos of it. GreenScore is an
          independent project, isn&apos;t run by any government body, and doesn&apos;t check names
          against an ID.
        </p>
      </div>
      <div className="flex flex-col justify-between gap-8 bg-leaf-deep p-6 text-white print:p-[10mm]">
        <p className="flex items-center gap-2.5 text-2xl heading print:text-3xl">
          <svg viewBox="0 0 20 20" className="size-7" aria-hidden="true">
            <path d="M2 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M5 13v5M10 8v10M15 2v16"
              stroke="var(--color-marigold)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
          GreenScore
        </p>
        <div>
          <QrCode
            value={verifyUrl}
            label="QR code that opens the online check"
            className="w-full max-w-48 rounded-control print:max-w-none"
          />
          <p className="mt-4 text-lg font-bold figures">{certificate.code}</p>
          <p className="mt-1 text-sm break-words text-white/80">
            Scan it, or enter the code at {new URL("/verify", verifyUrl).host}/verify
          </p>
        </div>
      </div>
    </article>
  );
}
