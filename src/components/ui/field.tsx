import type { ReactNode } from "react";

export const inputClass =
  "block w-full min-h-11 rounded-control border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted/80 hover:border-muted aria-invalid:border-clay";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
  }) => ReactNode;
}) {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-clay">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  const style = tone === "error" ? "bg-clay-soft text-clay" : "bg-leaf-soft text-leaf-deep";
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-control px-3 py-2 font-medium ${style}`}
    >
      {children}
    </p>
  );
}
