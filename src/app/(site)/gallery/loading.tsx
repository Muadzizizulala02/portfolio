import { Bone, PageHeaderSkeleton, PageSkeleton } from "@/components/site/skeleton";
import { GalleryTilesSkeleton } from "@/features/gallery/components/gallery-skeleton";

export default function GalleryLoading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <div data-skeleton-filters className="flex gap-2">
        {["w-12", "w-24", "w-20"].map((width) => (
          <Bone key={width} className={`h-7 rounded-full ${width}`} />
        ))}
      </div>
      <GalleryTilesSkeleton />
    </PageSkeleton>
  );
}
