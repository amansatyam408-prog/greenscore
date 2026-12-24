"use client";

import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { repeatPhotoChecks } from "@/server/actions/review";

export function RepeatChecksForm({ actionId }: { actionId: string }) {
  const { state, onSubmit, isPending } = useFormAction(repeatPhotoChecks);

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4"
    >
      <input type="hidden" name="actionId" value={actionId} />
      {state.status === "error" && <FormMessage tone="error">{state.message}</FormMessage>}
      <p className="grow text-muted">The automated photo checks haven&apos;t finished.</p>
      <Button variant="outline" disabled={isPending}>
        {isPending ? "Checking" : "Check photos now"}
      </Button>
    </form>
  );
}
