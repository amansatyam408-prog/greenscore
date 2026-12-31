"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { cancelDrive } from "@/server/actions/drives";

export function CancelForm({ driveId }: { driveId: string }) {
  const { state, onSubmit, isPending } = useFormAction(cancelDrive);
  const [isOpen, setIsOpen] = useState(false);
  const reasonError = state.fieldErrors?.reason?.[0];

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="min-h-8 justify-self-start font-semibold text-muted hover:underline"
      >
        Cancel this drive
      </button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-4 rounded-panel border border-line bg-surface p-5"
      noValidate
    >
      <input type="hidden" name="driveId" value={driveId} />
      {state.status === "error" && !reasonError && (
        <FormMessage tone="error">{state.message}</FormMessage>
      )}
      <Field
        id="reason"
        label="Why is it cancelled?"
        hint="Everyone who opens the drive sees this. It can't be undone."
        error={reasonError}
      >
        {(props) => (
          <textarea {...props} name="reason" rows={3} maxLength={300} className={inputClass} />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" disabled={isPending}>
          {isPending ? "Cancelling" : "Cancel drive"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
