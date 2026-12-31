import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MobileNav, SideNav, StaffLinks } from "@/components/app-nav";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonClass } from "@/components/ui/button";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const role = user.role as Role;

  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr] print:block">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-leaf-deep p-4 lg:flex print:hidden">
        <div className="px-2 py-3">
          <Brand />
        </div>
        <Link href="/actions/new" className={buttonClass("accent", "my-4")}>
          <Plus className="size-5" aria-hidden="true" />
          Log an action
        </Link>
        <SideNav role={role} />
        <div className="mt-auto border-t border-white/15 pt-4 text-white">
          <p className="truncate px-3 font-semibold">{user.name}</p>
          <p className="px-3 text-sm text-white/70">{ROLE_LABELS[role]}</p>
          <SignOutButton className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-white/80 hover:bg-white/10 hover:text-white" />
        </div>
      </aside>

      <header className="flex min-h-15 items-center justify-between bg-leaf-deep px-4 lg:hidden print:hidden">
        <Brand />
        <StaffLinks role={role} />
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 sm:px-8 lg:pt-10 lg:pb-12 print:max-w-none print:p-0">
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
