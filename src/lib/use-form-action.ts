"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { initialFormState, type FormState } from "@/server/actions/form-state";

/**
 * Runs a server action from `onSubmit` instead of the form's `action` prop.
 * React resets a form after its `action` finishes, which would discard what the
 * user entered whenever validation fails.
 */
export function useFormAction(
  action: (state: FormState, formData: FormData) => Promise<FormState>,
) {
  const [state, dispatch, isPending] = useActionState(action, initialFormState);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, onSubmit, isPending };
}
