"use client";

import { ACTION_TYPE_DETAILS, ACTION_TYPES, type ActionType } from "@/lib/action-types";
import { ActionIcon } from "./action-icon";

export function ActionTypeField({
  legend,
  value,
  onChange,
  error,
}: {
  legend: string;
  value: ActionType | null;
  onChange: (type: ActionType) => void;
  error?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "type-error" : undefined}>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACTION_TYPES.map((option) => (
          <label
            key={option}
            className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 hover:border-muted has-checked:border-leaf has-checked:bg-leaf-soft has-focus-visible:outline-3 has-focus-visible:outline-marigold"
          >
            <input
              type="radio"
              name="type"
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            <span className="mt-0.5 text-leaf">
              <ActionIcon type={option} />
            </span>
            <span>
              <span className="block font-semibold">{ACTION_TYPE_DETAILS[option].label}</span>
              <span className="block text-sm text-muted">
                {ACTION_TYPE_DETAILS[option].description}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id="type-error" className="mt-1.5 text-sm font-medium text-clay">
          {error}
        </p>
      )}
    </fieldset>
  );
}
