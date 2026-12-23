"use client";

import { useState } from "react";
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
  const [busyKinds, setBusyKinds] = useState<string[]>([]);
  const kinds = getRequiredPhotos(type ?? "community_cleanup");

  function handleBusyChange(kind: string, isBusy: boolean) {
    const next = busyKinds.filter((other) => other !== kind);
    if (isBusy) next.push(kind);
    setBusyKinds(next);
    onBusyChange(next.length > 0);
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
