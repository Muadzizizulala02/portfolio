"use client";

import { startTransition, useActionState, useCallback, useRef, useState } from "react";
import { fail, type ActionResult } from "@/lib/action-result";

const GENERIC_ERROR = "Something went wrong. Please try again.";

type Outcome<I, T> = { result: ActionResult<T>; input: I };

type Submission<I, T> = {
  state: ActionResult<T> | null;
  // The input that produced `state`, so callers can map results back to what was sent.
  submitted: I | null;
  pending: boolean;
  submit: (input: I) => void;
  // True after a successful save until the next edit.
  saved: boolean;
  markEdited: () => void;
};

// Not a form action: React resets uncontrolled fields once a form action completes,
// which would wipe what the Owner typed when validation fails.
export function useActionSubmit<I, T>(
  action: (input: I) => Promise<ActionResult<T>>,
): Submission<I, T> {
  // A ref, not `pending`: two submits in the same tick both see pending === false.
  const inFlight = useRef(false);
  const [edited, setEdited] = useState(false);
  const [outcome, dispatch, pending] = useActionState(
    async (_previous: Outcome<I, T> | null, input: I): Promise<Outcome<I, T>> => {
      try {
        return { result: await action(input), input };
      } catch {
        return { result: fail(GENERIC_ERROR), input };
      } finally {
        inFlight.current = false;
      }
    },
    null,
  );
  const submit = useCallback(
    (input: I) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setEdited(false);
      startTransition(() => dispatch(input));
    },
    [dispatch],
  );
  const markEdited = useCallback(() => setEdited(true), []);
  const state = outcome?.result ?? null;

  return {
    state,
    submitted: outcome?.input ?? null,
    pending,
    submit,
    saved: state?.success === true && !edited,
    markEdited,
  };
}
