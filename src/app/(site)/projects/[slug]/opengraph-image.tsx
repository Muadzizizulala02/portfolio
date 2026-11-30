import { loadOwnerName } from "@/features/profile/owner-name";
import { getPublishedProject } from "@/features/projects/repository";
import { loadOgCard } from "@/lib/og-card";
import { renderOgImage } from "@/lib/og-image";

export const dynamic = "force-dynamic";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = await loadOgCard(
    async () => {
      const project = await getPublishedProject(slug);
      return project && { title: project.title, subtitle: project.tagline };
    },
    await loadOwnerName(),
  );
  return renderOgImage(card);
}
