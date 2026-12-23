"use client";

import { Camera } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { formatDate } from "@/lib/dates";
import type { PhotoKind } from "@/lib/evidence";
import { preparePhoto, type PreparedPhoto } from "@/lib/prepare-photo";

type Selection = PreparedPhoto & { previewUrl: string };

function describe({ takenAt, position }: PreparedPhoto): string {
  if (!takenAt) return position ? "Location found in this photo" : "No date saved in this photo";
  return `Taken ${formatDate(takenAt)}${position ? ", with location" : ""}`;
}

export function PhotoInput({
  kind,
  label,
  errors,
  onBusyChange,
  onSelect,
}: {
  kind: PhotoKind;
  label: string;
  errors?: string[];
  onBusyChange: (isBusy: boolean) => void;
  onSelect?: (photo: PreparedPhoto) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [localError, setLocalError] = useState<string>();
  // An error from the server is about the previous photo, so it goes away when that changes.
  const [dismissedErrors, setDismissedErrors] = useState<string[]>();
  const problem = localError ?? (errors === dismissedErrors ? undefined : errors?.[0]);

  const previewUrl = selection?.previewUrl;
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);

  function clear() {
    if (inputRef.current) inputRef.current.value = "";
    setSelection(null);
    setLocalError(undefined);
    setDismissedErrors(errors);
  }

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const original = input.files?.[0];
    if (!original) return clear();

    setIsPreparing(true);
    onBusyChange(true);
    setLocalError(undefined);
    setDismissedErrors(errors);
    try {
      const photo = await preparePhoto(original);
      // Swap the original for the small version, so the form submits that one.
      const transfer = new DataTransfer();
      transfer.items.add(photo.file);
      input.files = transfer.files;

      setSelection({ ...photo, previewUrl: URL.createObjectURL(photo.file) });
      onSelect?.(photo);
    } catch (cause) {
      clear();
      setLocalError(cause instanceof Error ? cause.message : "This photo can't be used.");
    } finally {
      setIsPreparing(false);
      onBusyChange(false);
    }
  }

  return (
    <div>
      <label className="group relative block aspect-square cursor-pointer overflow-hidden rounded-control border-2 border-dashed border-line bg-mist hover:border-leaf has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-marigold sm:aspect-4/3">
        <input
          ref={inputRef}
          type="file"
          name={kind}
          accept="image/*"
          onChange={handleChange}
          aria-describedby={`${kind}-status`}
          aria-invalid={problem ? true : undefined}
          className="sr-only"
        />
        {selection && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selection.previewUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <span
          className={
            selection
              ? "absolute top-2 left-2 rounded-control bg-leaf-deep px-2.5 py-1 font-semibold text-white"
              : "absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center"
          }
        >
          {!selection && <Camera className="size-7 text-leaf" aria-hidden="true" />}
          <span className="font-semibold">{label}</span>
          {!selection && (
            <span className="text-sm text-muted">
              {isPreparing ? "Preparing photo" : "Take or choose a photo"}
            </span>
          )}
        </span>
      </label>
      <div id={`${kind}-status`} aria-live="polite" className="mt-1.5 text-sm">
        {problem && <p className="font-medium text-clay">{problem}</p>}
        {selection && !problem && (
          <p className="flex justify-between gap-3 text-muted">
            {describe(selection)}
            <button
              type="button"
              onClick={clear}
              className="shrink-0 font-semibold text-ink hover:underline"
            >
              Remove
            </button>
          </p>
        )}
      </div>
      <input
        type="hidden"
        name={`${kind}TakenAt`}
        value={selection?.takenAt?.toISOString() ?? ""}
      />
      <input type="hidden" name={`${kind}Latitude`} value={selection?.position?.latitude ?? ""} />
      <input type="hidden" name={`${kind}Longitude`} value={selection?.position?.longitude ?? ""} />
    </div>
  );
}
