import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { moreItems } from "@/components/nav-items";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonClass } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/layout";
import { hasRole, type Role } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "More" };

export default async function MorePage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader title="More" />
      <Panel>
        <ul className="divide-y divide-line">
          {moreItems
            .filter((item) => !item.role || hasRole(user.role as Role, item.role))
            .map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-14 items-center gap-4 px-5 font-semibold hover:text-leaf"
                >
                  <Icon className="size-5 text-leaf" aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="size-5 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
        </ul>
      </Panel>
      <nav aria-label="About" className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-medium">
        <Link href="/how-it-works" className="hover:underline">
          Rules and points
        </Link>
        <Link href="/privacy" className="hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="hover:underline">
          Terms
        </Link>
      </nav>
      <SignOutButton className={buttonClass("outline", "mt-5 w-full")} />
    </>
  );
}
