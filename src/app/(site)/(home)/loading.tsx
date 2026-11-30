import { Bone, PageSkeleton } from "@/components/site/skeleton";

export default function HomeLoading() {
  return (
    <PageSkeleton>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-5">
          <Bone className="h-10 w-72 sm:h-12" />
          <Bone className="h-6 w-48" />
          <Bone className="h-5 w-24" />
        </div>
        <div className="flex flex-col gap-6 border-t pt-8 lg:border-t-0 lg:pt-0">
          <Bone className="h-8 w-40" />
          <div className="flex gap-4">
            <Bone className="size-12 shrink-0 rounded-full" />
            <div className="flex flex-col gap-2">
              <Bone className="h-5 w-40" />
              <Bone className="h-4 w-32" />
              <Bone className="h-4 w-56" />
            </div>
          </div>
        </div>
      </div>
    </PageSkeleton>
  );
}
