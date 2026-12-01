import { Bone } from "@/components/site/skeleton";

// Mixed shapes, so the placeholder reads as the masonry grid it stands in for.
const SHAPES = [
  "aspect-[3/4]",
  "aspect-square",
  "aspect-[4/3]",
  "aspect-[4/5]",
  "aspect-video",
] as const;

export function GalleryTilesSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6"
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} data-skeleton-tile className="mb-3 break-inside-avoid">
          <Bone className={`rounded-lg ${SHAPES[index % SHAPES.length]}`} />
        </div>
      ))}
    </div>
  );
}
