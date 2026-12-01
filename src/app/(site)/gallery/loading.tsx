import { Bone, PageHeaderSkeleton, PageSkeleton } from "@/components/site/skeleton";

export default function GalleryLoading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((tile) => (
          <Bone key={tile} className="aspect-square rounded-lg" />
        ))}
      </div>
    </PageSkeleton>
  );
}
