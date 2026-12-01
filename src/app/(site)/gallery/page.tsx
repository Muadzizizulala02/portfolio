import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/site/section";
import { env } from "@/env";
import { GalleryBrowser } from "@/features/gallery/components/gallery-browser";
import { listGalleryPage } from "@/features/gallery/repository";
import { toGalleryView } from "@/features/gallery/view";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const INTRO = "Photos and videos.";

export function generateMetadata(): Metadata {
  return pageMetadata({ title: "Gallery", description: INTRO, path: "/gallery" });
}

export default async function GalleryPage() {
  const { items, hasMore } = await listGalleryPage(0);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Gallery" intro={INTRO} />
      {items.length > 0 ? (
        <GalleryBrowser
          initialItems={items.map((item) => toGalleryView(item, env.PUBLIC_MEDIA_BASE_URL))}
          initialHasMore={hasMore}
        />
      ) : (
        <EmptyState>Nothing in the gallery yet.</EmptyState>
      )}
    </div>
  );
}
