import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { normalizeCode } from "@/lib/codes";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Check a certificate" };

export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const { code: input } = await searchParams;
  const typed = typeof input === "string" ? input.trim() : "";
  const code = normalizeCode(typed);
  if (code) redirect(`/verify/${code}`);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-8 lg:py-20">
      <h1 className="text-5xl heading">Check a certificate</h1>
      <p className="mt-4 max-w-[58ch] text-lg text-muted">
        Enter the 12-character code from a GreenScore certificate or reward. You don&apos;t need an
        account.
      </p>
      <CodeForm code={typed} />
      {typed && (
        <p role="alert" className="mt-3 font-medium text-clay">
          That isn&apos;t a complete code. It has 12 letters and numbers, like 7KQ2-M9XA-04TB.
        </p>
      )}
    </div>
  );
}
