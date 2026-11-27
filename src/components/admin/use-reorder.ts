"use client";

import { useCallback, useRef, useState } from "react";
import type { ActionResult } from "@/lib/action-result";

const GENERIC_ERROR = "Something went wrong. Please try again.";

// Returns `items` unchanged unless `order` is a permutation of exactly these ids.
export function applyOrder<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[] | null,
): readonly T[] {
  if (!order || order.length !== items.length || new Set(order).size !== order.length) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = order.flatMap((id) => byId.get(id) ?? []);
  return ordered.length === items.length ? ordered : items;
}

type Reordering<T> = {
  items: readonly T[];
  onReorder: (next: T[]) => void;
  error: string | null;
};

// Shows the new order immediately, saves in call order, and reverts if a save fails.
export function useReorder<T extends { id: string }>(
  items: readonly T[],
  save: (ids: string[]) => Promise<ActionResult<unknown>>,
): Reordering<T> {
  const [order, setOrder] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const onReorder = useCallback(
    (next: T[]) => {
      const ids = next.map((item) => item.id);
      setOrder(ids);
      setError(null);
      queue.current = queue.current.then(async () => {
        try {
          const result = await save(ids);
          if (result.success) return;
          setOrder(null);
          setError(result.error);
        } catch {
          setOrder(null);
          setError(GENERIC_ERROR);
        }
      });
    },
    [save],
  );

  return { items: applyOrder(items, order), onReorder, error };
}
