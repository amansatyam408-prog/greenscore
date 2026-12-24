"use client";

import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { TIERS } from "@/lib/scoring";
import { useFormAction } from "@/lib/use-form-action";
import { createReward } from "@/server/actions/rewards";

export function RewardForm() {
  const { state, onSubmit, isPending } = useFormAction(createReward);
  const errorFor = (field: string) => state.fieldErrors?.[field]?.[0];

  return (
    <form onSubmit={onSubmit} className="grid gap-5 p-5" noValidate>
      {state.status === "error" && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field id="title" label="Title" error={errorFor("title")}>
        {(props) => <input {...props} name="title" maxLength={80} className={inputClass} />}
      </Field>
      <Field id="partner" label="Given by" error={errorFor("partner")}>
        {(props) => <input {...props} name="partner" maxLength={80} className={inputClass} />}
      </Field>
      <Field
        id="description"
        label="What people get"
        hint="Say how to use it, and until when."
        error={errorFor("description")}
      >
        {(props) => (
          <textarea {...props} name="description" rows={3} maxLength={300} className={inputClass} />
        )}
      </Field>
      <Field
        id="tier"
        label="Tier"
        hint="Everyone has Silver from the start, even without any approved work."
        error={errorFor("tier")}
      >
        {(props) => (
          <select {...props} name="tier" defaultValue="gold" className={inputClass}>
            {TIERS.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        id="stock"
        label="How many? (optional)"
        hint="Leave it empty for no limit."
        error={errorFor("stock")}
      >
        {(props) => (
          <input
            {...props}
            type="number"
            inputMode="numeric"
            name="stock"
            min={1}
            className={inputClass}
          />
        )}
      </Field>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="isSample" className="mt-1 size-5 accent-leaf" />
        <span>
          <span className="block font-semibold">This is a sample</span>
          <span className="block text-sm text-muted">
            It&apos;s marked as a sample everywhere, and can&apos;t be used.
          </span>
        </span>
      </label>
      <Button disabled={isPending}>{isPending ? "Adding" : "Add reward"}</Button>
    </form>
  );
}
