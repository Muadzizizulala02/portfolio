import { publicMediaUrl } from "@/features/media/public-url";
import type { Media } from "@/features/media/schema";
import { toEmbedUrl } from "@/features/projects/video-embed";
import { formatDate } from "@/lib/date";
import type { GalleryItem } from "./schema";

const WIDESCREEN = 9 / 16;

export type GalleryImage = { src: string; srcSet?: string };

export type GalleryView = {
  id: string;
  caption: string;
  date: string;
  albumId: string | null;
  alt: string;
  aspect: number; // height divided by width
  thumbnail: GalleryImage | null;
  content:
    | { type: "photo"; image: GalleryImage }
    | { type: "video"; src: string; poster: string | null }
    | { type: "embed"; src: string };
};

type Shown = Pick<GalleryView, "aspect" | "thumbnail" | "content">;

export function formatGalleryDate(date: string): string {
  return formatDate(new Date(`${date}T00:00:00Z`));
}

function imageOf(media: Media, baseUrl: string): GalleryImage {
  const srcSet = media.variantWidths
    .toSorted((a, b) => a - b)
    .map((width) => `${publicMediaUrl(media, width, baseUrl)} ${width}w`)
    .join(", ");
  return { src: publicMediaUrl(media, undefined, baseUrl), srcSet };
}

function aspectOf(media: Media | null): number {
  return media?.width && media.height ? media.height / media.width : WIDESCREEN;
}

function showUpload(media: Media, poster: Media | null, baseUrl: string): Shown {
  if (media.kind !== "video") {
    const image = imageOf(media, baseUrl);
    return { aspect: aspectOf(media), thumbnail: image, content: { type: "photo", image } };
  }
  const thumbnail = poster ? imageOf(poster, baseUrl) : null;
  const src = publicMediaUrl(media, undefined, baseUrl);
  return {
    aspect: aspectOf(poster),
    thumbnail,
    content: { type: "video", src, poster: thumbnail?.src ?? null },
  };
}

function showLink(videoUrl: string, thumbnailUrl: string | null): Shown {
  return {
    aspect: WIDESCREEN,
    thumbnail: thumbnailUrl ? { src: thumbnailUrl } : null,
    // Links are validated on the way in, so the fallback only covers a provider rule changing later.
    content: { type: "embed", src: toEmbedUrl(videoUrl) ?? "" },
  };
}

export function toGalleryView(item: GalleryItem, baseUrl: string): GalleryView {
  const { id, caption, date, albumId } = item;
  const shown =
    item.source === "link"
      ? showLink(item.videoUrl, item.thumbnailUrl)
      : showUpload(item.media, item.thumbnail, baseUrl);
  const noun = shown.content.type === "photo" ? "Photo" : "Video";
  const alt = caption || `${noun} from ${formatGalleryDate(date)}`;
  return { id, caption, date, albumId, alt, ...shown };
}
