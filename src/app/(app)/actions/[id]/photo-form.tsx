"use client";

import { useState } from "react";
import { PhotoFields } from "@/components/photo-fields";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import type { ActionType } from "@/lib/action-types";
import { useFormAction } from "@/lib/use-form-action";
import { savePhotos } from "@/server/actions/eco-actions";

export function PhotoForm({ actionId, type }: { actionId: string; type: ActionType }) {
  const { state, onSubmit, isPending } = useFormAction(savePhotos);
  const [isPreparing, setIsPreparing] = useState(false);

  return (
    <form onSubmit={onSubmit} className="grid gap-4 p-5">
      <input type="hidden" name="actionId" value={actionId} />
      {state.status === "error" && <FormMessage tone="error">{state.message}</FormMessage>}
      <PhotoFields type={type} fieldErrors={state.fieldErrors} onBusyChange={setIsPreparing} />
      <Button className="justify-self-start" disabled={isPending || isPreparing}>
        {isPending ? "Uploading" : "Save photos"}
      </Button>
    </form>
  );
}
