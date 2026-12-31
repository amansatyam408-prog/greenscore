"use client";

import { useState } from "react";
import { ActionTypeField } from "@/components/action-type-field";
import { LocationPicker, type Pin } from "@/components/map/location-picker";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import type { ActionType } from "@/lib/action-types";
import { MAX_CAPACITY } from "@/lib/drives";
import { useFormAction } from "@/lib/use-form-action";
import { createDrive } from "@/server/actions/drives";

export function DriveForm({
  city,
  today,
  latestDate,
}: {
  city: string;
  today: string;
  latestDate: string;
}) {
  const { state, onSubmit, isPending } = useFormAction(createDrive);
  const [type, setType] = useState<ActionType | null>(null);
  const [pin, setPin] = useState<Pin | null>(null);
  const errorFor = (field: string) => state.fieldErrors?.[field]?.[0];

  return (
    <form
      onSubmit={onSubmit}
      className="grid max-w-3xl gap-6 rounded-panel border border-line bg-surface p-5 sm:p-7"
      noValidate
    >
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}

      <ActionTypeField
        legend="What will you do?"
        value={type}
        onChange={setType}
        error={errorFor("type")}
      />

      <Field id="title" label="Title" error={errorFor("title")}>
        {(props) => (
          <input
            {...props}
            name="title"
            maxLength={80}
            placeholder="Sunday cleanup at Gandhi Ghat"
            className={inputClass}
          />
        )}
      </Field>

      <Field
        id="description"
        label="What should people know?"
        hint="The plan, what to bring, and how to find you."
        error={errorFor("description")}
      >
        {(props) => (
          <textarea
            {...props}
            name="description"
            rows={5}
            maxLength={1000}
            className={inputClass}
          />
        )}
      </Field>

      <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
        <Field
          id="locationName"
          label="Where do you meet?"
          hint="A street, park, ghat or building name."
          error={errorFor("locationName")}
        >
          {(props) => (
            <input {...props} name="locationName" maxLength={120} className={inputClass} />
          )}
        </Field>
        <Field id="city" label="City" error={errorFor("city")}>
          {(props) => (
            <input
              {...props}
              name="city"
              maxLength={60}
              autoComplete="address-level2"
              defaultValue={city}
              className={inputClass}
            />
          )}
        </Field>
      </div>

      <LocationPicker
        pin={pin}
        onChange={setPin}
        error={errorFor("latitude") ?? errorFor("longitude")}
      />

      <div className="grid gap-6 sm:grid-cols-3">
        <Field id="date" label="Date" error={errorFor("date")}>
          {(props) => (
            <input
              {...props}
              type="date"
              name="date"
              min={today}
              max={latestDate}
              className={inputClass}
            />
          )}
        </Field>
        <Field id="startTime" label="Starts" error={errorFor("startTime")}>
          {(props) => (
            <input
              {...props}
              type="time"
              name="startTime"
              defaultValue="07:00"
              className={inputClass}
            />
          )}
        </Field>
        <Field id="endTime" label="Ends" error={errorFor("endTime")}>
          {(props) => (
            <input
              {...props}
              type="time"
              name="endTime"
              defaultValue="09:00"
              className={inputClass}
            />
          )}
        </Field>
      </div>

      <Field
        id="capacity"
        label="How many can join? (optional)"
        hint="Besides you. Leave it empty for no limit."
        error={errorFor("capacity")}
      >
        {(props) => (
          <input
            {...props}
            type="number"
            inputMode="numeric"
            name="capacity"
            min={1}
            max={MAX_CAPACITY}
            className={`${inputClass} max-w-40`}
          />
        )}
      </Field>

      <Button className="justify-self-start" disabled={isPending}>
        {isPending ? "Saving" : "Publish drive"}
      </Button>
    </form>
  );
}
