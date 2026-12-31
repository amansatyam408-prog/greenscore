"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { deleteOwnAccount } from "@/server/actions/profile";

export function DeleteAccountForm({ email }: { email: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const { state, onSubmit, isPending } = useFormAction(deleteOwnAccount);

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className="min-h-8 font-semibold text-clay hover:underline"
      >
        Delete my account
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <p className="max-w-[60ch]">
        This deletes your actions, photos, points, certificates and rewards. It can&apos;t be
        undone. If other people joined your drives, the drive stays without your name, photos or
        description, so they keep their points.
      </p>
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field
        id="confirm-email"
        label={`Type ${email} to confirm`}
        error={state.fieldErrors?.email?.[0]}
      >
        {(field) => (
          <input {...field} type="email" name="email" autoComplete="off" className={inputClass} />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" disabled={isPending}>
          {isPending ? "Deleting" : "Delete my account"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setIsConfirming(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
