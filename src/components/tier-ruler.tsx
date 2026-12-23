import { getTierProgress, TIERS } from "@/lib/scoring";
import { tierColors } from "./tier-badge";

/** Every tier gets an equal length, so early progress stays visible. */
export function TierRuler({ points }: { points: number }) {
  const { current, next, pointsToNext, progress } = getTierProgress(points);
  const currentIndex = TIERS.indexOf(current);
  const position = ((currentIndex + progress) / TIERS.length) * 100;
  const summary = next
    ? `${points} points, ${current.name} tier. ${pointsToNext} points to ${next.name}.`
    : `${points} points, ${current.name} tier.`;

  return (
    <div role="img" aria-label={summary}>
      <div className="relative">
        <div className="grid grid-cols-3 gap-1">
          {TIERS.map((tier, index) => (
            <div key={tier.id} className="h-4 overflow-hidden rounded-[3px] bg-ink/10">
              <div
                className={`h-full ${tierColors[tier.id]}`}
                style={{
                  width: `${index < currentIndex ? 100 : index === currentIndex ? progress * 100 : 0}%`,
                }}
              />
            </div>
          ))}
        </div>
        <div
          className="absolute -top-1.5 h-7 w-1 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `clamp(2px, ${position}%, calc(100% - 2px))` }}
        />
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1 text-sm">
        {TIERS.map((tier) => (
          <div key={tier.id}>
            <span className={tier === current ? "font-bold" : "text-muted"}>{tier.name}</span>
            <span className="block text-muted figures">
              {tier.minPoints.toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
