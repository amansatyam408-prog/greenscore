"use client";

import type { DriveToLog } from "@/server/queries/drives";

export function AttendanceField({
  drive,
  attendees,
  onChange,
}: {
  drive: DriveToLog;
  attendees: ReadonlySet<string>;
  onChange: (attendees: ReadonlySet<string>) => void;
}) {
  const { participants } = drive;
  const hasEveryone = attendees.size === participants.length;

  function toggle(id: string) {
    const next = new Set(attendees);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  }

  return (
    <fieldset>
      <legend className="font-semibold">Who came?</legend>
      <input type="hidden" name="driveId" value={drive.id} />
      {participants.length === 0 ? (
        <p className="mt-1 text-muted">
          Nobody joined this drive on GreenScore, so only you get the points.
        </p>
      ) : (
        <>
          <div className="mt-1 mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <p className="max-w-[46ch] text-sm text-muted">
              Tick only people who were there. A moderator sees this list, and everyone on it gets
              the points.
            </p>
            <button
              type="button"
              onClick={() =>
                onChange(new Set(hasEveryone ? [] : participants.map((person) => person.id)))
              }
              className="min-h-8 font-semibold text-leaf hover:underline"
            >
              {hasEveryone ? "Clear all" : "Tick everyone"}
            </button>
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-control border border-line">
            {participants.map((person) => (
              <li key={person.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 has-checked:bg-leaf-soft">
                  <input
                    type="checkbox"
                    name="attendee"
                    value={person.id}
                    checked={attendees.has(person.id)}
                    onChange={() => toggle(person.id)}
                    className="size-5 accent-leaf"
                  />
                  {person.name}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </fieldset>
  );
}
