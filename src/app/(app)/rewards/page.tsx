import type { Metadata } from "next";
import Link from "next/link";
import { QrCode } from "@/components/qr-code";
import { TierBadge } from "@/components/tier-badge";
import { TierRuler } from "@/components/tier-ruler";
import { PageHeader, Panel } from "@/components/ui/layout";
import { formatDate } from "@/lib/dates";
import { getTierProgress, TIERS, type Tier } from "@/lib/scoring";
import { requireUser } from "@/lib/session";
import { getSiteUrl } from "@/lib/site-url";
import { getRewards, type RewardRecord } from "@/server/queries/rewards";
import { getScore } from "@/server/queries/scores";
import { ClaimForm } from "./claim-form";

export const metadata: Metadata = { title: "Tiers and rewards" };

export default async function RewardsPage() {
  const user = await requireUser();
  const [points, rewards, verifyUrl] = await Promise.all([
    getScore(user.id),
    getRewards(user.id),
    getSiteUrl("/verify/"),
  ]);
  const { next, pointsToNext } = getTierProgress(points);

  return (
    <>
      <PageHeader
        title="Tiers and rewards"
        description="Reaching a tier unlocks its rewards. Claiming one doesn't use up your points."
      />
      <Panel className="mb-8 p-5 sm:p-7">
        <p className="mb-5 text-lg">
          You have <strong>{points.toLocaleString("en-IN")} points</strong>
          {next && ` and need ${pointsToNext.toLocaleString("en-IN")} more for ${next.name}`}.
        </p>
        <TierRuler points={points} />
      </Panel>

      <div className="grid gap-8">
        {TIERS.map((tier) => (
          <TierSection
            key={tier.id}
            tier={tier}
            isReached={points >= tier.minPoints}
            rewards={rewards.filter((reward) => reward.tier === tier.id)}
            verifyUrl={verifyUrl}
          />
        ))}
      </div>
    </>
  );
}

function TierSection({
  tier,
  isReached,
  rewards,
  verifyUrl,
}: {
  tier: Tier;
  isReached: boolean;
  rewards: RewardRecord[];
  verifyUrl: string;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="text-2xl">
          <TierBadge tier={tier} />
        </h2>
        <p className="text-muted figures">
          {isReached ? "Reached" : `From ${tier.minPoints.toLocaleString("en-IN")} points`}
        </p>
      </div>
      <Panel>
        <ul className="divide-y divide-line">
          <li className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-4">
            <div>
              <h3 className="text-lg font-semibold">{tier.name} certificate</h3>
              <p className="text-muted">
                {tier.id === "silver"
                  ? "Ready after your first approved action. Each approved action can have its own certificate too."
                  : "Shows your points and how many actions they came from."}
              </p>
            </div>
            {isReached && (
              <Link href="/certificates" className="font-semibold text-leaf hover:underline">
                Go to certificates
              </Link>
            )}
          </li>
          {rewards.map((reward) => (
            <RewardItem
              key={reward.id}
              reward={reward}
              isReached={isReached}
              verifyUrl={verifyUrl}
            />
          ))}
        </ul>
      </Panel>
    </section>
  );
}

function RewardItem({
  reward,
  isReached,
  verifyUrl,
}: {
  reward: RewardRecord;
  isReached: boolean;
  verifyUrl: string;
}) {
  const { claim, remaining } = reward;

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-4">
      <div className="min-w-0 flex-[1_1_18rem]">
        <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
          {reward.title}
          {reward.isSample && (
            <span className="rounded-full bg-marigold-soft px-2.5 py-0.5 text-sm text-marigold-ink">
              Sample
            </span>
          )}
        </h3>
        <p className="max-w-[55ch] break-words">{reward.description}</p>
        <p className="mt-1 text-sm text-muted">
          {reward.isSample
            ? "Shows how rewards will work. No partner has agreed to it yet, so it can't be used."
            : `From ${reward.partner}.`}
          {remaining !== null && !claim && ` ${remaining} left.`}
        </p>
      </div>
      {claim ? (
        <div className="flex items-center gap-4">
          <div>
            <p className="text-sm text-muted">
              {claim.usedAt ? `Used on ${formatDate(claim.usedAt)}` : "Your code"}
            </p>
            <p className="text-lg font-bold whitespace-nowrap figures">{claim.code}</p>
          </div>
          {!claim.usedAt && (
            <QrCode
              value={verifyUrl + claim.code}
              label="QR code for this reward"
              className="size-24"
            />
          )}
        </div>
      ) : (
        isReached &&
        (remaining === 0 ? (
          <p className="font-semibold text-muted">All claimed</p>
        ) : (
          <ClaimForm rewardId={reward.id} title={reward.title} />
        ))
      )}
    </li>
  );
}
