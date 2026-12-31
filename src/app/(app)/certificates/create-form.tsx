"use client";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/lib/use-form-action";
import { createCertificate } from "@/server/actions/certificates";

export function CreateForm({
  name,
  value,
  title,
}: {
  name: "actionId" | "tier";
  value: string;
  title: string;
}) {
  const { state, onSubmit, isPending } = useFormAction(createCertificate);

  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name={name} value={value} />
      <Button variant="outline" aria-label={`Make certificate: ${title}`} disabled={isPending}>
        {isPending ? "Making" : "Make certificate"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="mt-2 font-medium text-clay">
          {state.message}
        </p>
      )}
    </form>
  );
}
