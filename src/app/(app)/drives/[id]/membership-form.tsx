"use client";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/lib/use-form-action";
import { joinDrive, leaveDrive } from "@/server/actions/drives";

export function MembershipForm({ driveId, isJoined }: { driveId: string; isJoined: boolean }) {
  const { state, onSubmit, isPending } = useFormAction(isJoined ? leaveDrive : joinDrive);

  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="driveId" value={driveId} />
      <Button variant={isJoined ? "outline" : "primary"} className="w-full" disabled={isPending}>
        {isJoined ? "Leave this drive" : "Join this drive"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="mt-2 font-medium text-clay">
          {state.message}
        </p>
      )}
    </form>
  );
}
