"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { withdrawAction } from "@/server/actions/eco-actions";

const linkClass = "min-h-8 text-sm font-semibold hover:underline disabled:opacity-60";

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button className={`${linkClass} text-clay`} disabled={pending}>
      {pending ? "Withdrawing" : "Yes, withdraw"}
    </button>
  );
}

export function WithdrawButton({ actionId }: { actionId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <button
        type="button"
        className={`${linkClass} text-muted`}
        onClick={() => setIsConfirming(true)}
      >
        Withdraw
      </button>
    );
  }

  return (
    <form action={withdrawAction} className="flex flex-col items-end">
      <input type="hidden" name="actionId" value={actionId} />
      <ConfirmButton />
      <button
        type="button"
        className={`${linkClass} text-muted`}
        onClick={() => setIsConfirming(false)}
      >
        Keep it
      </button>
    </form>
  );
}
