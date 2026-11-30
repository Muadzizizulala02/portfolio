import { getPublishedPost } from "@/features/posts/repository";
import { loadOwnerName } from "@/features/profile/owner-name";
import { loadOgCard } from "@/lib/og-card";
import { renderOgImage } from "@/lib/og-image";

export const dynamic = "force-dynamic";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = await loadOgCard(
    async () => {
      const post = await getPublishedPost(slug);
      return post && { title: post.title, subtitle: post.excerpt };
    },
    await loadOwnerName(),
  );
  return renderOgImage(card);
}
