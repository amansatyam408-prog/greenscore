import { ACTION_TYPE_DETAILS, type ActionType } from "./action-types";

export const GROUP_BONUS_RATE = 0.15;
export const GROUP_MIN_PARTICIPANTS = 2;

export type PointsBreakdown = { base: number; groupBonus: number; total: number };

export function calculatePoints(input: {
  type: ActionType;
  participants: number;
}): PointsBreakdown {
  const base = ACTION_TYPE_DETAILS[input.type].basePoints;
  const groupBonus =
    input.participants >= GROUP_MIN_PARTICIPANTS ? Math.round(base * GROUP_BONUS_RATE) : 0;

  return { base, groupBonus, total: base + groupBonus };
}

export const TIER_IDS = ["silver", "gold", "diamond"] as const;
export type TierId = (typeof TIER_IDS)[number];

export const TIERS = [
  { id: "silver", name: "Silver", minPoints: 0 },
  { id: "gold", name: "Gold", minPoints: 500 },
  { id: "diamond", name: "Diamond", minPoints: 2000 },
] as const;

export type Tier = (typeof TIERS)[number];

export const getTier = (id: TierId): Tier => TIERS.find((tier) => tier.id === id)!;

export function getTierProgress(points: number) {
  const index = TIERS.findLastIndex((tier) => points >= tier.minPoints);
  const current = TIERS[Math.max(index, 0)]!;
  const next: Tier | null = TIERS[Math.max(index, 0) + 1] ?? null;

  if (!next) return { current, next, pointsToNext: 0, progress: 1 };

  const span = next.minPoints - current.minPoints;
  return {
    current,
    next,
    pointsToNext: next.minPoints - points,
    progress: Math.max(0, points - current.minPoints) / span,
  };
}
