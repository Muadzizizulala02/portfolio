import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";
import { Carousel } from "./carousel";
import { PROJECT_IMAGE } from "./fit-screen";

type Screenshot = { media: Media; caption: string };

type ScreenshotGalleryProps = {
  cover: Media | null;
  screenshots: readonly Screenshot[];
  title: string;
};

export function ScreenshotGallery({ cover, screenshots, title }: ScreenshotGalleryProps) {
  const shots = screenshots.map(({ media, caption }, index) => ({
    media,
    caption,
    alt: media.alt || caption || `${title} screenshot ${index + 1}`,
  }));
  const slides = cover ? [{ media: cover, caption: "", alt: cover.alt || title }, ...shots] : shots;
  if (slides.length === 0) return null;
  return (
    <Carousel label="Screenshots">
      {slides.map(({ media, caption, alt }) => (
        <figure key={media.id} className="flex flex-col gap-2">
          <MediaImage
            media={media}
            sizes="(min-width: 960px) 896px, 100vw"
            alt={alt}
            className={PROJECT_IMAGE}
          />
          {caption ? <figcaption className="text-sm text-muted">{caption}</figcaption> : null}
        </figure>
      ))}
    </Carousel>
  );
}
