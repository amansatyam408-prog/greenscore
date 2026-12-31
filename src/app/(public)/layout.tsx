import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { getCurrentUser } from "@/lib/session";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-leaf-deep text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Brand />
          <nav aria-label="Main" className="flex items-center gap-1 font-medium">
            <Link
              href="/how-it-works"
              className="inline-flex min-h-11 items-center px-3 hover:underline max-sm:hidden"
            >
              How it works
            </Link>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="inline-flex min-h-11 items-center rounded-control border border-white/35 px-4 hover:bg-white/10"
            >
              {user ? "Dashboard" : "Sign in"}
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6 text-muted sm:px-8">
          <p>GreenScore is an independent project. It isn&apos;t run by any government body.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 font-medium text-ink">
            <Link href="/how-it-works" className="hover:underline">
              Rules and points
            </Link>
            <Link href="/verify" className="hover:underline">
              Check a certificate
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
