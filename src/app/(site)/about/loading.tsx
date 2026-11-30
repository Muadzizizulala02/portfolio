import { Bone, PageHeaderSkeleton, PageSkeleton, TextSkeleton } from "@/components/site/skeleton";

export default function AboutLoading() {
  return (
    <PageSkeleton>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-8">
          <PageHeaderSkeleton />
          <TextSkeleton />
        </div>
        <div className="flex flex-col gap-6">
          <Bone className="h-8 w-40" />
          <TextSkeleton />
        </div>
      </div>
    </PageSkeleton>
  );
}
