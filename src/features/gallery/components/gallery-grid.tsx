import type { CSSProperties } from "react";
import { layoutMasonry, type MasonryColumn } from "../masonry";
import type { GalleryView } from "../view";
import { GalleryThumbnail } from "./gallery-thumbnail";

// Must match the column counts in globals.css.
export const COLUMN_COUNTS = [2, 3, 4, 5, 6] as const;

const TILE_SIZES =
  "(min-width: 1536px) 17vw, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

type Variables = CSSProperties & Record<`--${string}`, string | number>;

function listHeight(columns: readonly MasonryColumn[]): string {
  const heights = columns.map(
    ({ height, count }) => `calc(${height} * var(--col) + ${Math.max(count - 1, 0)} * var(--gap))`,
  );
  return `max(${heights.join(", ")})`;
}

// One layout per column count; the stylesheet picks the one that fits the screen.
function layoutAll(aspects: readonly number[]) {
  const layouts = COLUMN_COUNTS.map((count) => ({ count, ...layoutMasonry(aspects, count) }));
  const listStyle: Variables = Object.fromEntries(
    layouts.map(({ count, columns }) => [`--h${count}`, listHeight(columns)]),
  );

  function itemStyle(index: number): Variables {
    const positions = layouts.flatMap(({ count, slots }) => {
      const { column, above, row } = slots[index]!;
      return [
        [`--c${count}`, column],
        [`--a${count}`, above],
        [`--r${count}`, row],
      ];
    });
    return { "--aspect": aspects[index]!, ...Object.fromEntries(positions) };
  }

  return { listStyle, itemStyle };
}

function PlayIcon() {
  return (
    <span
      data-play-icon
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <span className="grid size-12 place-items-center rounded-full bg-bg/80 text-fg">▶</span>
    </span>
  );
}

type GalleryGridProps = {
  items: readonly GalleryView[];
  onSelect: (index: number) => void;
};

export function GalleryGrid({ items, onSelect }: GalleryGridProps) {
  const { listStyle, itemStyle } = layoutAll(items.map((item) => item.aspect));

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
                sizes={TILE_SIZES}
                className="size-full"
                placeholder
              />
              {item.content.type === "photo" ? null : <PlayIcon />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
