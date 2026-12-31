import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ShareButton } from "@/components/share-button";
import { describeCertificate } from "@/lib/certificates";
import { requireUser } from "@/lib/session";
import { getSiteUrl } from "@/lib/site-url";
import { getCertificate } from "@/server/queries/certificates";
import { CertificateSheet } from "./certificate-sheet";
import { DeleteForm } from "./delete-form";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Certificate" };

export default async function CertificatePage({ params }: PageProps<"/certificates/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const certificate = await getCertificate(id, user.id);
  if (!certificate) notFound();

  const verifyPath = `/verify/${certificate.code}`;

  return (
    <>
      <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
      <h1 className="sr-only">Certificate: {describeCertificate(certificate).title}</h1>
      <CertificateSheet certificate={certificate} verifyUrl={await getSiteUrl(verifyPath)} />
      <div className="mt-6 print:hidden">
        <div className="flex flex-wrap gap-3">
          <PrintButton />
          <ShareButton path={verifyPath} title="GreenScore certificate" />
        </div>
        <p className="mt-4 max-w-[60ch] text-muted">
          To get a PDF, choose &quot;Save as PDF&quot; as the printer. Anyone with the code or link
          can see the name and details on this certificate, even if your profile is private.
        </p>
        <DeleteForm certificateId={certificate.id} />
      </div>
    </>
  );
}
