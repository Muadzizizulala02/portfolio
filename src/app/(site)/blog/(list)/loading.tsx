import { Bone, PageHeaderSkeleton, PageSkeleton } from "@/components/site/skeleton";

export default function BlogLoading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className="flex flex-col gap-3">
            <Bone className="aspect-video rounded-lg" />
            <Bone className="h-6 w-3/4" />
            <Bone className="h-4 w-full" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
