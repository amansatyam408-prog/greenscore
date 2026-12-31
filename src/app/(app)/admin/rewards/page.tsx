import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel } from "@/components/ui/layout";
import { getTier } from "@/lib/scoring";
import { requireRole } from "@/lib/session";
import { setRewardHidden } from "@/server/actions/rewards";
import { getAllRewards } from "@/server/queries/rewards";
import { RewardForm } from "./reward-form";

export const metadata: Metadata = { title: "Manage rewards" };

export default async function AdminRewardsPage() {
  await requireRole("admin");
  const rewards = await getAllRewards();

  return (
    <>
      <PageHeader
        title="Manage rewards"
        description="Add a real reward once a partner has agreed to it. To check or use up a code, open it on the check page."
        action={
          <Link href="/verify" className="font-semibold text-leaf hover:underline">
            Check a code
          </Link>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_21rem]">
        <Panel title="Rewards">
          {rewards.length > 0 ? (
            <ul className="divide-y divide-line">
              {rewards.map((reward) => (
                <li
                  key={reward.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{reward.title}</p>
                    <p className="text-sm break-words text-muted">
                      {[
                        getTier(reward.tier).name,
                        reward.isSample ? "sample" : reward.partner,
                        reward.stock === null
                          ? `${reward.claimed} claimed`
                          : `${reward.claimed} of ${reward.stock} claimed`,
                        reward.isHidden && "hidden",
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  <form action={setRewardHidden}>
                    <input type="hidden" name="rewardId" value={reward.id} />
                    <input type="hidden" name="isHidden" value={String(!reward.isHidden)} />
                    <Button
                      variant="outline"
                      aria-label={`${reward.isHidden ? "Show" : "Hide"} ${reward.title}`}
                    >
                      {reward.isHidden ? "Show" : "Hide"}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No rewards yet">
              <p>Add the first one with the form.</p>
            </EmptyState>
          )}
        </Panel>
        <Panel title="Add a reward">
          <RewardForm key={rewards.length} />
        </Panel>
      </div>
    </>
  );
}
