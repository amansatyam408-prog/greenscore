"use client";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/lib/use-form-action";
import { claimReward } from "@/server/actions/rewards";

export function ClaimForm({ rewardId, title }: { rewardId: string; title: string }) {
  const { state, onSubmit, isPending } = useFormAction(claimReward);

  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="rewardId" value={rewardId} />
      <Button aria-label={`Claim ${title}`} disabled={isPending}>
        {isPending ? "Claiming" : "Claim"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="mt-2 font-medium text-clay">
          {state.message}
        </p>
      )}
    </form>
  );
}
