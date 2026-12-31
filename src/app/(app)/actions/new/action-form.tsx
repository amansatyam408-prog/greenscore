"use client";

import { useState } from "react";
import { ActionTypeField } from "@/components/action-type-field";
import { LocationPicker, type Pin } from "@/components/map/location-picker";
import { PhotoFields } from "@/components/photo-fields";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, inputClass } from "@/components/ui/field";
import type { ActionType } from "@/lib/action-types";
import { calculatePoints } from "@/lib/scoring";
import { useFormAction } from "@/lib/use-form-action";
import { MAX_PARTICIPANTS } from "@/lib/validation";
import { createAction } from "@/server/actions/eco-actions";
import type { DriveToLog } from "@/server/queries/drives";
import { AttendanceField } from "./attendance-field";

export function ActionForm({
  today,
  earliestDate,
  drive,
}: {
  today: string;
  earliestDate: string;
  /** Set when an organiser logs a drive. Its type and date are already known. */
  drive: DriveToLog | null;
}) {
  const { state, onSubmit, isPending } = useFormAction(createAction);
  const [type, setType] = useState<ActionType | null>(drive?.type ?? null);
  const [participants, setParticipants] = useState("1");
  const [pin, setPin] = useState<Pin | null>(
    drive && {
      latitude: drive.latitude,
      longitude: drive.longitude,
      source: "map",
      accuracy: null,
    },
  );
  const [attendees, setAttendees] = useState<ReadonlySet<string>>(new Set());
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);

  function changeAttendees(next: ReadonlySet<string>) {
    setAttendees(next);
    // People without an account can raise this number, but it can't be below the ticked ones.
    setParticipants((current) => String(Math.max(Number(current) || 1, next.size + 1)));
  }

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

        {drive ? (
          <AttendanceField drive={drive} attendees={attendees} onChange={changeAttendees} />
        ) : (
          <ActionTypeField
            legend="What did you do?"
            value={type}
            onChange={setType}
            error={errorFor("type")}
          />
        )}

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
            <input
              {...props}
              name="locationName"
              maxLength={120}
              defaultValue={drive?.locationName}
              className={inputClass}
            />
          )}
        </Field>

        <LocationPicker
          pin={pin}
          onChange={setPin}
          error={errorFor("latitude") ?? errorFor("longitude")}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <Field
            id="occurredOn"
            label="Date"
            hint={drive ? "The day of the drive." : undefined}
            error={errorFor("occurredOn")}
          >
            {(props) => (
              <input
                {...props}
                type="date"
                name="occurredOn"
                min={earliestDate}
                max={today}
                defaultValue={drive?.date ?? today}
                readOnly={drive !== null}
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
        {drive && <p className="text-muted">for you and everyone you ticked</p>}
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
