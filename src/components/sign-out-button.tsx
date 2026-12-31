"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ className = "" }: { className?: string }) {
  const [isPending, setIsPending] = useState(false);

  async function signOut() {
    setIsPending(true);
    const { error } = await authClient.signOut();
    if (error) return setIsPending(false);
    // A full page load clears everything the previous user had in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <button type="button" onClick={signOut} disabled={isPending} className={className}>
      <LogOut className="size-5" aria-hidden="true" />
      {isPending ? "Signing out" : "Sign out"}
    </button>
  );
}
