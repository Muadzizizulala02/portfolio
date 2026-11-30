import { Bone, PageHeaderSkeleton, PageSkeleton } from "@/components/site/skeleton";

export default function ProjectsLoading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <Bone key={card} className="h-28 rounded-lg" />
        ))}
      </div>
    </PageSkeleton>
  );
}
