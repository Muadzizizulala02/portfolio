import { env } from "@/env";
import { GalleryManager } from "@/features/gallery/components/gallery-manager";
import { listAlbums } from "@/features/gallery/album-repository";
import { listGalleryItems } from "@/features/gallery/repository";
import { toGalleryView } from "@/features/gallery/view";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminGalleryPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const [items, albums] = await Promise.all([listGalleryItems(), listAlbums()]);

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Gallery</h1>
      <GalleryManager
        items={items.map((item) => toGalleryView(item, env.PUBLIC_MEDIA_BASE_URL))}
        albums={albums}
      />
    </main>
  );
}
