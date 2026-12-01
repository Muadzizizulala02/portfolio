import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/site/section";
import { env } from "@/env";
import { listAlbumsWithItems } from "@/features/gallery/album-repository";
import type { Album } from "@/features/gallery/album-schema";
import { AlbumSwitcher } from "@/features/gallery/components/album-switcher";
import { GalleryBrowser } from "@/features/gallery/components/gallery-browser";
import { listGalleryPage } from "@/features/gallery/repository";
import { toGalleryView } from "@/features/gallery/view";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const INTRO = "Photos and videos.";

type Props = { searchParams: Promise<{ album?: string | string[] }> };

// A missing, empty or repeated album in the address falls back to All.
async function readSelection({ searchParams }: Props) {
  const [{ album: slug }, albums] = await Promise.all([searchParams, listAlbumsWithItems()]);
  const selected: Album | undefined = albums.find((album) => album.slug === slug);
  return { albums, selected };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { selected } = await readSelection(props);
  return pageMetadata({
    title: selected ? `${selected.name} · Gallery` : "Gallery",
    description: INTRO,
    path: selected ? `/gallery?album=${selected.slug}` : "/gallery",
  });
}

export default async function GalleryPage(props: Props) {
  const { albums, selected } = await readSelection(props);
  const { items, hasMore } = await listGalleryPage(0, selected?.id);
  const slug = selected?.slug ?? null;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Gallery" intro={INTRO} />
      <AlbumSwitcher albums={albums} selected={slug}>
        {items.length > 0 ? (
          <GalleryBrowser
            // Remounted per filter so no tiles, offset or viewer carry over. Slugs are never empty.
            key={slug ?? ""}
            album={slug}
            initialItems={items.map((item) => toGalleryView(item, env.PUBLIC_MEDIA_BASE_URL))}
            initialHasMore={hasMore}
          />
        ) : (
          <EmptyState>Nothing in the gallery yet.</EmptyState>
        )}
      </AlbumSwitcher>
    </div>
  );
}
