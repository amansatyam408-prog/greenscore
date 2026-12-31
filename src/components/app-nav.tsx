"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasRole, type Role } from "@/lib/roles";
import { mobileItems, moreItems, navItems, type NavItem } from "./nav-items";

export function SideNav({ role }: { role: Role }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {navItems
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

const moreItem: NavItem = { href: "/more", label: "More", icon: Ellipsis };

export function MobileNav() {
  const pathname = usePathname();
  // Pages without their own tab belong to "More".
  const currentHref = moreItems.some((item) => item.href === pathname) ? moreItem.href : pathname;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      {[...mobileItems, moreItem].map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={currentHref === href ? "page" : undefined}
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
  const staffItems = navItems.filter((item) => item.role && hasRole(role, item.role));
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
