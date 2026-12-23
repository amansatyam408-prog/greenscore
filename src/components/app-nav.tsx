"use client";

import {
  ClipboardCheck,
  LayoutDashboard,
  ListChecks,
  Newspaper,
  Plus,
  Settings2,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasRole, type Role } from "@/lib/roles";

type NavItem = { href: Route; label: string; icon: LucideIcon; role?: Role };

const items: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/actions", label: "My actions", icon: ListChecks },
  { href: "/feed", label: "Feed", icon: Newspaper },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/moderation", label: "Review queue", icon: ClipboardCheck, role: "moderator" },
  { href: "/admin", label: "Admin", icon: Settings2, role: "admin" },
];

export function SideNav({ role }: { role: Role }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items
        .filter((item) => !item.role || hasRole(role, item.role))
        .map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="flex min-h-11 items-center gap-3 rounded-control px-3 text-white/80 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:font-semibold aria-[current=page]:text-white"
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
    </nav>
  );
}

const mobileItems: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/feed", label: "Feed", icon: Newspaper },
  { href: "/actions/new", label: "Log", icon: Plus },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {mobileItems.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="flex min-h-15 flex-col items-center justify-center gap-0.5 text-sm text-muted aria-[current=page]:font-bold aria-[current=page]:text-leaf"
        >
          <Icon className="size-5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function StaffLinks({ role }: { role: Role }) {
  const pathname = usePathname();
  const staffItems = items.filter((item) => item.role && hasRole(role, item.role));
  if (staffItems.length === 0) return null;

  return (
    <nav aria-label="Staff" className="flex gap-1">
      {staffItems.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={pathname === href ? "page" : undefined}
          className="grid size-11 place-items-center rounded-control text-white/80 aria-[current=page]:bg-white/15 aria-[current=page]:text-white"
        >
          <Icon className="size-5" aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}
