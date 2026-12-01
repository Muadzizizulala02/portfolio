import type { CSSProperties } from "react";
import { layoutMasonry, type MasonryColumn } from "../masonry";
import type { GalleryView } from "../view";
import { GalleryThumbnail } from "./gallery-thumbnail";

// Must match the column counts in globals.css.
const NARROW = 2;
const WIDE = 3;

type Variables = CSSProperties & Record<`--${string}`, string | number>;

function listHeight(columns: readonly MasonryColumn[]): string {
  const heights = columns.map(
    ({ height, count }) => `calc(${height} * var(--col) + ${Math.max(count - 1, 0)} * var(--gap))`,
  );
  return `max(${heights.join(", ")})`;
}

function PlayIcon() {
  return (
    <span
      data-play-icon
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <span className="grid size-12 place-items-center rounded-full bg-black/60 text-white">▶</span>
    </span>
  );
}

type GalleryGridProps = {
  items: readonly GalleryView[];
  onSelect: (index: number) => void;
};

export function GalleryGrid({ items, onSelect }: GalleryGridProps) {
  const aspects = items.map((item) => item.aspect);
  const narrow = layoutMasonry(aspects, NARROW);
  const wide = layoutMasonry(aspects, WIDE);
  const listStyle: Variables = {
    "--h2": listHeight(narrow.columns),
    "--h3": listHeight(wide.columns),
  };

  function itemStyle(index: number): Variables {
    const two = narrow.slots[index]!;
    const three = wide.slots[index]!;
    return {
      "--aspect": aspects[index]!,
      "--c2": two.column,
      "--a2": two.above,
      "--r2": two.row,
      "--c3": three.column,
      "--a3": three.above,
      "--r3": three.row,
    };
  }

  return (
    <div className="masonry">
      <ul aria-label="Gallery items" style={listStyle}>
        {items.map((item, index) => (
          <li key={item.id} style={itemStyle(index)}>
            <button
              type="button"
              aria-label={item.alt}
              onClick={() => onSelect(index)}
              className="relative block size-full overflow-hidden rounded-lg border bg-surface transition-opacity hover:opacity-90"
            >
              <GalleryThumbnail
                image={item.thumbnail}
                alt={item.alt}
                sizes="(min-width: 640px) 33vw, 50vw"
                className="size-full"
              />
              {item.content.type === "photo" ? null : <PlayIcon />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
