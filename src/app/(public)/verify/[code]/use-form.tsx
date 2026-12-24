"use client";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/lib/use-form-action";
import { markClaimUsed } from "@/server/actions/rewards";

/** For staff, when the reward is handed over. */
export function UseForm({ code }: { code: string }) {
  const { state, onSubmit, isPending } = useFormAction(markClaimUsed);

  return (
    <form onSubmit={onSubmit} className="mt-6">
      <input type="hidden" name="code" value={code} />
      <Button disabled={isPending}>{isPending ? "Saving" : "Mark as used"}</Button>
      <p className="mt-2 text-sm text-muted">Only staff see this. It can&apos;t be undone.</p>
      {state.status === "error" && (
        <p role="alert" className="mt-2 font-medium text-clay">
          {state.message}
        </p>
      )}
    </form>
  );
}
