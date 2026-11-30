import { Bone, PageSkeleton } from "@/components/site/skeleton";

export default function BlogLoading() {
  return (
    <PageSkeleton>
      <div className="flex flex-col items-center gap-5">
        <Bone className="h-10 w-48 sm:h-12" />
        <Bone className="h-6 w-full max-w-sm" />
      </div>
      <div className="mx-auto flex w-full max-w-4xl flex-wrap justify-center gap-x-6 gap-y-12">
        {[0, 1].map((card) => (
          <div key={card} className="flex w-full flex-col gap-3 sm:w-[calc(50%-0.75rem)]">
            <Bone className="aspect-video rounded-lg" />
            <Bone className="h-6 w-3/4" />
            <Bone className="h-4 w-full" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
