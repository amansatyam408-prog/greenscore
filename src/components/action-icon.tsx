import { Droplets, Megaphone, Recycle, Sprout, Trash2, type LucideIcon } from "lucide-react";
import type { ActionType } from "@/lib/action-types";

const icons: Record<ActionType, LucideIcon> = {
  community_cleanup: Trash2,
  tree_planting: Sprout,
  waste_segregation: Recycle,
  water_conservation: Droplets,
  awareness_drive: Megaphone,
};

export function ActionIcon({
  type,
  className = "size-5",
}: {
  type: ActionType;
  className?: string;
}) {
  const Icon = icons[type];
  return <Icon className={className} aria-hidden="true" />;
}
