"use client";

import { startTransition, useActionState, useCallback } from "react";
import { fail, type ActionResult } from "@/lib/action-result";

const GENERIC_ERROR = "Something went wrong. Please try again.";

type Submission<I, T> = {
  state: ActionResult<T> | null;
  pending: boolean;
  submit: (input: I) => void;
};

// Not a form action: React resets uncontrolled fields once a form action completes,
// which would wipe what the Owner typed when validation fails.
export function useActionSubmit<I, T>(
  action: (input: I) => Promise<ActionResult<T>>,
): Submission<I, T> {
  const [state, dispatch, pending] = useActionState(
    async (_previous: ActionResult<T> | null, input: I): Promise<ActionResult<T>> => {
      try {
        return await action(input);
      } catch {
        return fail(GENERIC_ERROR);
      }
    },
    null,
  );
  const submit = useCallback((input: I) => startTransition(() => dispatch(input)), [dispatch]);
  return { state, pending, submit };
}
