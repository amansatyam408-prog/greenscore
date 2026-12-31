"use client";

import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { MAX_NOTE_LENGTH } from "@/lib/validation";
import { appealAction } from "@/server/actions/review";

export function AppealForm({ actionId, deadline }: { actionId: string; deadline: string }) {
  const { state, onSubmit, isPending } = useFormAction(appealAction);
  const messageError = state.fieldErrors?.message?.[0];

  return (
    <form onSubmit={onSubmit} className="grid gap-4 p-5" noValidate>
      <input type="hidden" name="actionId" value={actionId} />
      <p className="max-w-[65ch] text-muted">
        A different moderator will look at it again. You can appeal once, until {deadline}, and
        their answer is final.
      </p>
      {state.status === "error" && !messageError && (
        <FormMessage tone="error">{state.message}</FormMessage>
      )}
      <Field id="message" label="What did the review miss?" error={messageError}>
        {(props) => (
          <textarea
            {...props}
            name="message"
            rows={4}
            maxLength={MAX_NOTE_LENGTH}
            className={inputClass}
          />
        )}
      </Field>
      <Button className="justify-self-start" disabled={isPending}>
        {isPending ? "Sending" : "Send appeal"}
      </Button>
    </form>
  );
}
