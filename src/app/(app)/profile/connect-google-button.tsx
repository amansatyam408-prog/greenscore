"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

export function ConnectGoogleButton() {
  const [isPending, setIsPending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function connect() {
    setIsPending(true);
    setHasFailed(false);
    const result = await authClient
      .linkSocial({ provider: "google", callbackURL: "/profile", errorCallbackURL: "/profile" })
      .catch(() => null);
    // On success the browser is already on its way to Google.
    if (result && !result.error) return;
    setHasFailed(true);
    setIsPending(false);
  }

  return (
    <>
      {hasFailed && <FormMessage tone="error">Couldn&apos;t open Google. Try again.</FormMessage>}
      <Button type="button" variant="outline" disabled={isPending} onClick={connect}>
        Connect Google
      </Button>
    </>
  );
}
