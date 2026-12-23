import type { Tier } from "@/lib/scoring";

export const tierColors: Record<Tier["id"], string> = {
  silver: "bg-tier-silver",
  gold: "bg-tier-gold",
  diamond: "bg-tier-diamond",
};

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold">
      <span
        className={`size-3 rotate-45 rounded-[2px] ${tierColors[tier.id]}`}
        aria-hidden="true"
      />
      {tier.name}
    </span>
  );
}
