"use client";

import { useState, type ReactNode } from "react";
import { reorder } from "@/lib/reorder";

type SortableListProps<T extends { id: string }> = {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (items: T[]) => void;
  itemLabel?: (item: T, index: number) => string;
  label?: string;
};

const buttonClass = "rounded border px-2 py-1 aria-disabled:opacity-40";

function defaultItemLabel(_item: unknown, index: number): string {
  return `item ${index + 1}`;
}

export function SortableList<T extends { id: string }>({
  items,
  renderItem,
  onReorder,
  itemLabel = defaultItemLabel,
  label,
}: SortableListProps<T>) {
  const [announcement, setAnnouncement] = useState("");

  function move(index: number, offset: -1 | 1): void {
    const target = index + offset;
    const item = items[index];
    if (!item || target < 0 || target >= items.length) return;
    onReorder(reorder(items, index, target));
    setAnnouncement(`${itemLabel(item, index)} moved to position ${target + 1} of ${items.length}`);
  }

  return (
    <>
      <ul aria-label={label} className="flex flex-col gap-3">
        {items.map((item, index) => {
          const name = itemLabel(item, index);
          return (
            <li key={item.id} className="flex items-start gap-3">
              <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
              <div className="flex gap-1">
                <button
                  type="button"
                  className={buttonClass}
                  aria-label={`Move ${name} up`}
                  aria-disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  aria-label={`Move ${name} down`}
                  aria-disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
