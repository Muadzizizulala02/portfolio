import { getPublishedProjectPreview } from "@/features/projects/repository";
import { serveOgImage } from "@/lib/og-route";

export const dynamic = "force-dynamic";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return serveOgImage(slug, async (validSlug) => {
    const project = await getPublishedProjectPreview(validSlug);
    return project && { title: project.title, subtitle: project.tagline };
  });
}
