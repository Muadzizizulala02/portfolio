import type { ReactNode } from "react";

export function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-md bg-border ${className}`} />;
}

export function PageSkeleton({ children }: { children: ReactNode }) {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading page
      </p>
      <div aria-hidden="true" className="flex flex-col gap-8">
        {children}
      </div>
    </div>
  );
}

export function PageHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Bone className="h-10 w-48 sm:h-12" />
      <Bone className="h-6 w-full max-w-sm" />
    </div>
  );
}

export function TextSkeleton({ className = "max-w-[35rem]" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <Bone className="h-4 w-full" />
      <Bone className="h-4 w-11/12" />
      <Bone className="h-4 w-full" />
      <Bone className="h-4 w-2/3" />
    </div>
  );
}
