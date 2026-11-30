import { useState } from "react";
import type { Media } from "@/features/media/schema";
import type { FieldErrors } from "@/lib/action-result";
import { MAX_SCREENSHOTS, type ProjectEdit } from "../schema";

export type Item = { id: string; media: Media; caption: string };

export const NO_ERRORS: FieldErrors = {};

type ScreenshotItems = {
  items: Item[];
  full: boolean;
  visibleErrors: FieldErrors;
  add: (media: Media) => void;
  setCaption: (id: string, caption: string) => void;
  remove: (id: string) => void;
  reorder: (next: Item[]) => void;
};

export function useScreenshotItems(
  initial: ProjectEdit["screenshots"],
  errors: FieldErrors,
  onEdit?: () => void,
): ScreenshotItems {
  const [items, setItems] = useState<Item[]>(() => initial.map((shot) => ({ ...shot })));
  // Row errors are keyed by position at submit time, so they are hidden once the list is rearranged.
  const [staleFor, setStaleFor] = useState<FieldErrors | null>(null);
  const full = items.length >= MAX_SCREENSHOTS;

  function change(next: Item[], rearranged: boolean): void {
    setItems(next);
    if (rearranged) setStaleFor(errors);
    onEdit?.();
  }

  return {
    items,
    full,
    visibleErrors: staleFor === errors ? NO_ERRORS : errors,
    add(media) {
      // A batch upload calls this repeatedly from one render, so it must build on the latest list.
      setItems((current) =>
        current.length >= MAX_SCREENSHOTS || current.some((item) => item.media.id === media.id)
          ? current
          : [...current, { id: `new-${media.id}`, media, caption: "" }],
      );
      onEdit?.();
    },
    setCaption(id, caption) {
      change(
        items.map((item) => (item.id === id ? { ...item, caption } : item)),
        false,
      );
    },
    remove(id) {
      change(
        items.filter((item) => item.id !== id),
        true,
      );
    },
    reorder: (next) => change(next, true),
  };
}
