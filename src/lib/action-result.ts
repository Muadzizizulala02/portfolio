import { z } from "zod";

export type FieldErrors = Record<string, string[]>;

export type ActionResult<T> =
  { success: true; data: T } | { success: false; error: string; fieldErrors?: FieldErrors };

export function ok<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function fail(error: string, fieldErrors?: FieldErrors): ActionResult<never> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error };
}

export function failFromZod(error: z.ZodError): ActionResult<never> {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path.join(".");
    if (field) fieldErrors[field] = [...(fieldErrors[field] ?? []), issue.message];
  }
  const message = error.issues[0]?.message ?? "Invalid input";
  return fail(message, Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined);
}
