import { loadOwnerName } from "@/features/profile/owner-name";
import { listPublishedPosts } from "@/features/posts/repository";
import { buildRss } from "@/lib/rss";
import { siteUrl } from "@/lib/seo";

// The build has no database, so the feed is generated per request and cached by the CDN instead.
export const dynamic = "force-dynamic";

const FEED_DESCRIPTION = "Notes on building and running software.";

export async function GET(): Promise<Response> {
  const [posts, ownerName] = await Promise.all([listPublishedPosts(), loadOwnerName()]);
  const xml = buildRss(posts, {
    url: siteUrl(),
    title: `Blog · ${ownerName}`,
    description: FEED_DESCRIPTION,
  });
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=600",
    },
  });
}
