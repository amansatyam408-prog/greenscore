"use client";

import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { useFormAction } from "@/lib/use-form-action";
import { updateProfile } from "@/server/actions/profile";

export function ProfileForm({
  name,
  city,
  isPublic,
}: {
  name: string;
  city: string;
  isPublic: boolean;
}) {
  const { state, onSubmit, isPending } = useFormAction(updateProfile);

  return (
    <form onSubmit={onSubmit} className="grid gap-6 p-5" noValidate>
      {state.message && (
        <FormMessage tone={state.status === "error" ? "error" : "success"}>
          {state.message}
        </FormMessage>
      )}
      <Field id="name" label="Name" error={state.fieldErrors?.name?.[0]}>
        {(field) => (
          <input
            {...field}
            name="name"
            autoComplete="name"
            defaultValue={name}
            className={inputClass}
          />
        )}
      </Field>
      <Field
        id="city"
        label="City"
        hint="Used for city rankings."
        error={state.fieldErrors?.city?.[0]}
      >
        {(field) => (
          <input
            {...field}
            name="city"
            autoComplete="address-level2"
            defaultValue={city}
            className={inputClass}
          />
        )}
      </Field>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="isPublic"
          defaultChecked={isPublic}
          className="mt-1 size-5 accent-leaf"
        />
        <span>
          <span className="block font-semibold">Show my name publicly</span>
          <span className="block text-sm text-muted">
            When off, you leave the leaderboard and appear as &quot;Private citizen&quot; in the
            feed.
          </span>
        </span>
      </label>
      <Button className="justify-self-start" disabled={isPending}>
        {isPending ? "Saving" : "Save profile"}
      </Button>
    </form>
  );
}
