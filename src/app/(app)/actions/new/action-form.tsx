"use client";

import { useState } from "react";
import { ActionIcon } from "@/components/action-icon";
import { LocationPicker, type Pin } from "@/components/map/location-picker";
import { PhotoFields } from "@/components/photo-fields";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import { ACTION_TYPE_DETAILS, ACTION_TYPES, type ActionType } from "@/lib/action-types";
import { calculatePoints } from "@/lib/scoring";
import { useFormAction } from "@/lib/use-form-action";
import { MAX_PARTICIPANTS } from "@/lib/validation";
import { createAction } from "@/server/actions/eco-actions";

export function ActionForm({ today, earliestDate }: { today: string; earliestDate: string }) {
  const { state, onSubmit, isPending } = useFormAction(createAction);
  const [type, setType] = useState<ActionType | null>(null);
  const [participants, setParticipants] = useState("1");
  const [pin, setPin] = useState<Pin | null>(null);
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);

  const errorFor = (field: string) => state.fieldErrors?.[field]?.[0];
  const points = type && calculatePoints({ type, participants: Number(participants) || 1 });

  return (
    <form
      onSubmit={onSubmit}
      className="grid items-start gap-5 md:grid-cols-[1fr_17rem]"
      noValidate
    >
      <div className="grid gap-6 rounded-panel border border-line bg-surface p-5 sm:p-7">
        {state.message && <FormMessage tone="error">{state.message}</FormMessage>}

        <fieldset aria-describedby={errorFor("type") ? "type-error" : undefined}>
          <legend className="mb-2 font-semibold">What did you do?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACTION_TYPES.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 hover:border-muted has-checked:border-leaf has-checked:bg-leaf-soft has-focus-visible:outline-3 has-focus-visible:outline-marigold"
              >
                <input
                  type="radio"
                  name="type"
                  value={option}
                  checked={type === option}
                  onChange={() => setType(option)}
                  className="sr-only"
                />
                <span className="mt-0.5 text-leaf">
                  <ActionIcon type={option} />
                </span>
                <span>
                  <span className="block font-semibold">{ACTION_TYPE_DETAILS[option].label}</span>
                  <span className="block text-sm text-muted">
                    {ACTION_TYPE_DETAILS[option].description}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {errorFor("type") && (
            <p id="type-error" className="mt-1.5 text-sm font-medium text-clay">
              {errorFor("type")}
            </p>
          )}
        </fieldset>

        <Field
          id="description"
          label="Describe it"
          hint="What changed because of your work?"
          error={errorFor("description")}
        >
          {(props) => (
            <textarea
              {...props}
              name="description"
              rows={4}
              maxLength={500}
              className={inputClass}
            />
          )}
        </Field>

        <Field
          id="locationName"
          label="Where was it?"
          hint="A street, park, ghat or building name."
          error={errorFor("locationName")}
        >
          {(props) => (
            <input {...props} name="locationName" maxLength={120} className={inputClass} />
          )}
        </Field>

        <LocationPicker
          pin={pin}
          onChange={setPin}
          error={errorFor("latitude") ?? errorFor("longitude")}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <Field id="occurredOn" label="Date" error={errorFor("occurredOn")}>
            {(props) => (
              <input
                {...props}
                type="date"
                name="occurredOn"
                min={earliestDate}
                max={today}
                defaultValue={today}
                className={inputClass}
              />
            )}
          </Field>
          <Field
            id="participants"
            label="People involved, including you"
            error={errorFor("participants")}
          >
            {(props) => (
              <input
                {...props}
                type="number"
                inputMode="numeric"
                name="participants"
                min={1}
                max={MAX_PARTICIPANTS}
                value={participants}
                onChange={(event) => setParticipants(event.target.value)}
                className={inputClass}
              />
            )}
          </Field>
        </div>

        <fieldset>
          <legend className="font-semibold">Add photos</legend>
          <p className="mt-1 mb-3 text-sm text-muted">
            {type === "awareness_drive"
              ? "Show the group during the session."
              : "Take both from the same spot, so the change is easy to see."}{" "}
            Other members can see them once your action is approved, so ask people before you
            photograph them.
          </p>
          <PhotoFields
            type={type}
            fieldErrors={state.fieldErrors}
            onBusyChange={setIsPreparingPhoto}
            onSelect={({ position }) => {
              if (!position) return;
              setPin((current) => current ?? { ...position, source: "photo", accuracy: null });
            }}
          />
        </fieldset>
      </div>

      <aside className="rounded-panel border border-line bg-surface p-5 md:sticky md:top-6">
        <h2 className="text-xl heading">If approved</h2>
        <p className="mt-1 text-6xl heading text-leaf figures" aria-live="polite">
          {points ? `+${points.total}` : "0"}
        </p>
        <dl className="mt-3 grid gap-1 border-t border-line pt-3 text-muted">
          <div className="flex justify-between">
            <dt>Action</dt>
            <dd className="figures">{points?.base ?? 0}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Group bonus, 2 or more people</dt>
            <dd className="figures">{points?.groupBonus ?? 0}</dd>
          </div>
        </dl>
        <Button className="mt-5 w-full" disabled={isPending || isPreparingPhoto}>
          {isPending ? "Uploading" : "Submit for review"}
        </Button>
        <p className="mt-3 text-sm text-muted">
          You can submit without photos and add them later. Review starts once they&apos;re in.
        </p>
      </aside>
    </form>
  );
}
