"use client";

import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import { GENERIC_ERROR } from "@/lib/messages";

type RunAction = {
  run: (action: () => Promise<ActionResult<unknown>>, onSuccess?: () => void) => void;
  error: string | null;
  pending: boolean;
};

// For one-off buttons (delete) that have no form: surfaces the failure message.
export function useRunAction(): RunAction {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    (action: () => Promise<ActionResult<unknown>>, onSuccess?: () => void) => {
      setError(null);
      startTransition(async () => {
        try {
          const result = await action();
          if (result.success) onSuccess?.();
          else setError(result.error);
        } catch {
          setError(GENERIC_ERROR);
        }
      });
    },
    [],
  );

  return { run, error, pending };
}
