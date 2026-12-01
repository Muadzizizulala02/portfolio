import type { MetadataRoute } from "next";
import { listPublishedPostEntries } from "@/features/posts/repository";
import { listPublishedProjectEntries } from "@/features/projects/repository";
import { siteUrl } from "@/lib/seo";

// The build has no database, so the sitemap is generated per request.
export const dynamic = "force-dynamic";

const STATIC_PATHS = ["/", "/about", "/projects", "/blog", "/gallery"];

type Entry = { slug: string; updatedAt: Date };

function entryUrls(base: string, section: string, entries: readonly Entry[]) {
  return entries.map(({ slug, updatedAt }) => ({
    url: `${base}/${section}/${slug}`,
    lastModified: updatedAt,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [projects, posts] = await Promise.all([
    listPublishedProjectEntries(),
    listPublishedPostEntries(),
  ]);
  return [
    ...STATIC_PATHS.map((path) => ({ url: `${base}${path}` })),
    ...entryUrls(base, "projects", projects),
    ...entryUrls(base, "blog", posts),
  ];
}
