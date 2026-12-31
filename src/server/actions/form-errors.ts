import { z } from "zod";
import type { FormState } from "./form-state";

const CHECK_FIELDS = "Check the highlighted fields.";

export const fail = (message: string): FormState => ({ status: "error", message });

export const failFields = (fieldErrors: FormState["fieldErrors"]): FormState => ({
  status: "error",
  message: CHECK_FIELDS,
  fieldErrors,
});

export const describeIssues = (error: z.ZodError): FormState =>
  failFields(z.flattenError(error).fieldErrors);
