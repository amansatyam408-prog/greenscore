"use client";

import { useRef } from "react";
import type { ActionType } from "@/lib/action-types";
import { getPhotoLabel, getRequiredPhotos } from "@/lib/evidence";
import type { PreparedPhoto } from "@/lib/prepare-photo";
import type { FormState } from "@/server/actions/form-state";
import { PhotoInput } from "./photo-input";

/** The photo slots an action type needs. Reports when a photo is still being prepared. */
export function PhotoFields({
  type,
  fieldErrors,
  onBusyChange,
  onSelect,
}: {
  type: ActionType | null;
  fieldErrors: FormState["fieldErrors"];
  onBusyChange: (isBusy: boolean) => void;
  onSelect?: (photo: PreparedPhoto) => void;
}) {
  // A ref, because both photos can be prepared at once and each must see the current set.
  const busyKinds = useRef(new Set<string>());
  const kinds = getRequiredPhotos(type ?? "community_cleanup");

  function handleBusyChange(kind: string, isBusy: boolean) {
    if (isBusy) busyKinds.current.add(kind);
    else busyKinds.current.delete(kind);
    onBusyChange(busyKinds.current.size > 0);
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {kinds.map((kind) => (
        <PhotoInput
          key={kind}
          kind={kind}
          label={getPhotoLabel(type, kind)}
          errors={fieldErrors?.[kind]}
          onBusyChange={(isBusy) => handleBusyChange(kind, isBusy)}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
