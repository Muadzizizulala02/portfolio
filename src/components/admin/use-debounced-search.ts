"use client";

import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/lib/action-result";

const DEFAULT_DELAY_MS = 300;
const UNAVAILABLE_TEXT = "Search is unavailable";

export type SearchState<T> =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "done"; items: T[] }
  | { phase: "error"; message: string };

const IDLE = { phase: "idle" } as const;

export function useDebouncedSearch<T>(
  query: string,
  search: (query: string) => Promise<ActionResult<T[]>>,
  delayMs = DEFAULT_DELAY_MS,
): SearchState<T> {
  const trimmed = query.trim();
  const [state, setState] = useState<SearchState<T>>(IDLE);
  // Latest-ref so an inline `search` prop does not restart the debounce on every render.
  const searchRef = useRef(search);
  useEffect(() => {
    searchRef.current = search;
  });

  useEffect(() => {
    if (!trimmed) return;
    let current = true;
    const timer = setTimeout(() => {
      setState({ phase: "loading" });
      searchRef.current(trimmed).then(
        (result) => {
          if (!current) return;
          setState(
            result.success
              ? { phase: "done", items: result.data }
              : { phase: "error", message: result.error },
          );
        },
        () => current && setState({ phase: "error", message: UNAVAILABLE_TEXT }),
      );
    }, delayMs);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed, delayMs]);

  return trimmed ? state : IDLE;
}
