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

type MoveButtonProps = {
  direction: "up" | "down";
  name: string;
  unavailable: boolean;
  onMove: () => void;
};

// aria-disabled instead of disabled so keyboard focus stays on the button at the list ends.
function MoveButton({ direction, name, unavailable, onMove }: MoveButtonProps) {
  return (
    <button
      type="button"
      className={buttonClass}
      aria-label={`Move ${name} ${direction}`}
      aria-disabled={unavailable}
      onClick={onMove}
    >
      {direction === "up" ? "↑" : "↓"}
    </button>
  );
}

type SortableItemProps = {
  name: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (offset: -1 | 1) => void;
  children: ReactNode;
};

function SortableItem({ name, isFirst, isLast, onMove, children }: SortableItemProps) {
  return (
    <li className="flex items-start gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex gap-1">
        <MoveButton direction="up" name={name} unavailable={isFirst} onMove={() => onMove(-1)} />
        <MoveButton direction="down" name={name} unavailable={isLast} onMove={() => onMove(1)} />
      </div>
    </li>
  );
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
        {items.map((item, index) => (
          <SortableItem
            key={item.id}
            name={itemLabel(item, index)}
            isFirst={index === 0}
            isLast={index === items.length - 1}
            onMove={(offset) => move(index, offset)}
          >
            {renderItem(item, index)}
          </SortableItem>
        ))}
      </ul>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
