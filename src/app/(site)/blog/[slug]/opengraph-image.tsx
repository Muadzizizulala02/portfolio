import { getPublishedPostPreview } from "@/features/posts/repository";
import { serveOgImage } from "@/lib/og-route";

export const dynamic = "force-dynamic";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return serveOgImage(slug, async (validSlug) => {
    const post = await getPublishedPostPreview(validSlug);
    return post && { title: post.title, subtitle: post.excerpt };
  });
}
