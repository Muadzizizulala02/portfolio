"use client";

import { startTransition, useActionState, useCallback, useRef, useState } from "react";
import { fail, type ActionResult } from "@/lib/action-result";
import { GENERIC_ERROR } from "@/lib/messages";

type Outcome<I, T> = { result: ActionResult<T>; input: I; sequence: number };

type Dispatched<I> = { input: I; sequence: number };

type Submission<I, T> = {
  state: ActionResult<T> | null;
  // The input that produced `state`, so callers can map results back to what was sent.
  submitted: I | null;
  pending: boolean;
  submit: (input: I) => void;
  // True once the latest submission succeeded, until the next edit. False while a re-save is pending.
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
  const submissions = useRef(0);
  const [latest, setLatest] = useState(0);
  const [outcome, dispatch, pending] = useActionState(
    async (
      _previous: Outcome<I, T> | null,
      { input, sequence }: Dispatched<I>,
    ): Promise<Outcome<I, T>> => {
      try {
        return { result: await action(input), input, sequence };
      } catch {
        return { result: fail(GENERIC_ERROR), input, sequence };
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
      submissions.current += 1;
      const sequence = submissions.current;
      setEdited(false);
      setLatest(sequence);
      startTransition(() => dispatch({ input, sequence }));
    },
    [dispatch],
  );
  const markEdited = useCallback(() => setEdited(true), []);
  const state = outcome?.result ?? null;
  // The kept result belongs to an earlier submission while a newer one is still pending.
  const settled = outcome?.sequence === latest;

  return {
    state,
    submitted: outcome?.input ?? null,
    pending,
    submit,
    saved: settled && state?.success === true && !edited,
    markEdited,
  };
}
