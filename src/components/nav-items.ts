import {
  Award,
  CalendarDays,
  ClipboardCheck,
  Gift,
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
import type { Role } from "@/lib/roles";

export type NavItem = { href: Route; label: string; icon: LucideIcon; role?: Role };

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/actions", label: "My actions", icon: ListChecks },
  { href: "/feed", label: "Feed", icon: Newspaper },
  { href: "/drives", label: "Drives", icon: CalendarDays },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/certificates", label: "Certificates", icon: Award },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/moderation", label: "Review queue", icon: ClipboardCheck, role: "moderator" },
  { href: "/admin", label: "Admin", icon: Settings2, role: "admin" },
];

/** The tabs on a phone. Everything else is on the "More" page. */
export const mobileItems: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/feed", label: "Feed", icon: Newspaper },
  { href: "/actions/new", label: "Log", icon: Plus },
  { href: "/drives", label: "Drives", icon: CalendarDays },
];

export const moreItems = navItems.filter(
  (item) => !mobileItems.some((mobileItem) => mobileItem.href === item.href),
);
