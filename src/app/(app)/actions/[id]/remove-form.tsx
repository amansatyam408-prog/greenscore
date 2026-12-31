"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { removeAction } from "@/server/actions/admin";

export function RemoveForm({ actionId }: { actionId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const { state, onSubmit, isPending } = useFormAction(removeAction);

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className="min-h-8 justify-self-start text-sm font-semibold text-clay hover:underline"
      >
        Remove this action
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <p>
        This deletes the action, its photos and everyone&apos;s points for it. It can&apos;t be
        undone.
      </p>
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <input type="hidden" name="actionId" value={actionId} />
      <Field
        id="remove-reason"
        label="Reason"
        hint="Only admins see this."
        error={state.fieldErrors?.reason?.[0]}
      >
        {(field) => <textarea {...field} name="reason" rows={3} className={inputClass} />}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" disabled={isPending}>
          {isPending ? "Removing" : "Remove action"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setIsConfirming(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
