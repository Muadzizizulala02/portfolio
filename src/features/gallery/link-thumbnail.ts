import "server-only";
import { z } from "zod";
import { toEmbedUrl } from "@/features/projects/video-embed";
import { httpsUrlSchema } from "@/lib/https-url";

const LOOKUP_TIMEOUT_MS = 5000;

// Keyed by the host of the embed URL, which toEmbedUrl has already normalised.
const OEMBED_ENDPOINTS: Record<string, string> = {
  "player.vimeo.com": "https://vimeo.com/api/oembed.json",
  "www.loom.com": "https://www.loom.com/v1/oembed",
};
const YOUTUBE_HOST = "www.youtube-nocookie.com";

const oembedSchema = z.object({ thumbnail_url: httpsUrlSchema });

async function askProvider(endpoint: string, link: string): Promise<string | null> {
  try {
    const response = await fetch(`${endpoint}?url=${encodeURIComponent(link)}`, {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const parsed = oembedSchema.safeParse(await response.json());
    return parsed.success ? parsed.data.thumbnail_url : null;
  } catch {
    // A thumbnail is optional: the Gallery shows a placeholder instead.
    return null;
  }
}

export async function findLinkThumbnail(url: string): Promise<string | null> {
  const embed = toEmbedUrl(url);
  if (!embed) return null;
  const { hostname, pathname } = new URL(embed);
  if (hostname === YOUTUBE_HOST) {
    return `https://i.ytimg.com/vi/${pathname.split("/").at(-1)}/hqdefault.jpg`;
  }
  const endpoint = OEMBED_ENDPOINTS[hostname];
  return endpoint ? askProvider(endpoint, url.trim()) : null;
}
