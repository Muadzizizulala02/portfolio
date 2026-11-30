import "server-only";
import { loadOwnerName } from "@/features/profile/owner-name";
import { resolveOgCard, type OgSource } from "./og-card";
import { renderOgImage } from "./og-image";

export const OG_CACHE_PUBLISHED = "public, max-age=0, s-maxage=600, stale-while-revalidate=60";
const NO_STORE = "no-store";

// The 404 and the error fallback must not be cached: a CDN would otherwise keep serving them
// after the Post is published or the database recovers.
export async function serveOgImage(
  slug: string,
  lookup: (slug: string) => Promise<OgSource | null>,
): Promise<Response> {
  const result = await resolveOgCard(slug, lookup, loadOwnerName);
  if (result.status === "missing") {
    return new Response("Not found", { status: 404, headers: { "cache-control": NO_STORE } });
  }
  return renderOgImage(result.card, result.status === "found" ? OG_CACHE_PUBLISHED : NO_STORE);
}
