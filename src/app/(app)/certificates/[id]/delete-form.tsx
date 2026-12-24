"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteCertificate } from "@/server/actions/certificates";

export function DeleteForm({ certificateId }: { certificateId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className="mt-4 min-h-8 font-semibold text-muted hover:underline"
      >
        Delete this certificate
      </button>
    );
  }

  return (
    <form action={deleteCertificate} className="mt-4">
      <input type="hidden" name="certificateId" value={certificateId} />
      <p className="mb-3 max-w-[60ch]">
        Printed copies will no longer pass the online check. You can make a new one with a new code.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger">Delete certificate</Button>
        <Button type="button" variant="outline" onClick={() => setIsConfirming(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
