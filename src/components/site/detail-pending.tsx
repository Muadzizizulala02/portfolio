"use client";

import { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
import { Bone, PageSkeleton, TextSkeleton } from "./skeleton";

// A loading.tsx on the detail routes would stream a 200 for missing pages, so the clicked link
// shows the skeleton instead. Render it inside a <Link>.
export function DetailPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div className="delayed-appear fixed inset-0 z-50 overflow-hidden bg-bg">
      <div className="h-16 border-b" />
      <div className="mx-auto w-full max-w-4xl px-5 pt-10 sm:px-10 sm:pt-12">
        <PageSkeleton>
          <div className="flex flex-col items-center gap-5">
            <Bone className="h-10 w-3/4 sm:h-12" />
            <Bone className="h-6 w-1/2" />
          </div>
          <Bone className="aspect-video w-full rounded-lg" />
          <div className="mx-auto w-full max-w-[35rem]">
            <TextSkeleton />
          </div>
        </PageSkeleton>
      </div>
    </div>,
    document.body,
  );
}
