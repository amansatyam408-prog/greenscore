"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";

/** Opens the phone's share menu, or copies the link where there is none. */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const labels = { idle: "Share", copied: "Link copied", failed: "Copying is blocked" };

  async function share() {
    const url = new URL(path, window.location.origin).href;
    if (navigator.share) {
      // Rejects when someone closes the menu, which needs no message.
      return navigator.share({ title, url }).catch(() => undefined);
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <Button type="button" variant="outline" onClick={share}>
      <Share2 className="size-5" aria-hidden="true" />
      <span aria-live="polite">{labels[status]}</span>
    </Button>
  );
}
