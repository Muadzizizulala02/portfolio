import { env } from "@/env";
import { publicMediaUrl } from "./public-url";
import type { Media } from "./schema";

export function mediaUrl(
  media: Media,
  width?: number,
  baseUrl: string = env.PUBLIC_MEDIA_BASE_URL,
): string {
  return publicMediaUrl(media, width, baseUrl);
}
