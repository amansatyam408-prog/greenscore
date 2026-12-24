"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import {
  REJECTION_REASON_LABELS,
  REJECTION_REASONS,
  type DecisionOutcome,
  type RejectionReason,
} from "@/lib/review";
import { useFormAction } from "@/lib/use-form-action";
import { MAX_NOTE_LENGTH } from "@/lib/validation";
import { decideAction } from "@/server/actions/review";

export function DecisionForm({
  actionId,
  photoIds,
  points,
  attendeeCount,
  isAppeal,
}: {
  actionId: string;
  photoIds: string[];
  points: number;
  /** People besides the author who get the same points. */
  attendeeCount: number;
  isAppeal: boolean;
}) {
  const { state, onSubmit, isPending } = useFormAction(decideAction);
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);
  const [reason, setReason] = useState<RejectionReason | "">("");
  const errorFor = (field: string) => state.fieldErrors?.[field]?.[0];

  const options: { value: DecisionOutcome; label: string; text: string; checked: string }[] = [
    {
      value: "approved",
      label: "Approve",
      text:
        attendeeCount > 0
          ? `Gives ${points} points to each of ${attendeeCount + 1} people`
          : `Adds ${points} points to the citizen's score`,
      checked: "has-checked:border-leaf has-checked:bg-leaf-soft",
    },
    {
      value: "rejected",
      label: "Reject",
      text: isAppeal ? "This is final" : "The citizen can appeal once",
      checked: "has-checked:border-clay has-checked:bg-clay-soft",
    },
  ];

  return (
    <form onSubmit={onSubmit} className="grid gap-5 p-5" noValidate>
      <input type="hidden" name="actionId" value={actionId} />
      <input type="hidden" name="photoIds" value={photoIds.join()} />
      {state.status === "error" && <FormMessage tone="error">{state.message}</FormMessage>}

      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Decision</legend>
        {options.map((option) => (
          <label
            key={option.value}
            className={`cursor-pointer rounded-control border border-line p-3 hover:border-muted has-focus-visible:outline-3 has-focus-visible:outline-marigold ${option.checked}`}
          >
            <input
              type="radio"
              name="outcome"
              value={option.value}
              checked={outcome === option.value}
              onChange={() => setOutcome(option.value)}
              className="sr-only"
            />
            <span className="block font-semibold">{option.label}</span>
            <span className="block text-sm text-muted">{option.text}</span>
          </label>
        ))}
      </fieldset>

      {outcome === "rejected" && (
        <Field id="reason" label="Main reason" error={errorFor("reason")}>
          {(props) => (
            <select
              {...props}
              name="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value as RejectionReason)}
              className={inputClass}
            >
              <option value="" disabled>
                Choose a reason
              </option>
              {REJECTION_REASONS.map((option) => (
                <option key={option} value={option}>
                  {REJECTION_REASON_LABELS[option]}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}

      {outcome && (
        <>
          <Field
            id="note"
            label={outcome === "rejected" ? "What should they know?" : "Note (optional)"}
            hint="The citizen will see this. They won't see your name."
            error={errorFor("note")}
          >
            {(props) => (
              <textarea
                {...props}
                name="note"
                rows={3}
                maxLength={MAX_NOTE_LENGTH}
                className={inputClass}
              />
            )}
          </Field>
          <Button
            variant={outcome === "rejected" ? "danger" : "primary"}
            className="justify-self-start"
            disabled={isPending}
          >
            {isPending ? "Saving" : outcome === "rejected" ? "Reject action" : "Approve action"}
          </Button>
        </>
      )}
    </form>
  );
}
