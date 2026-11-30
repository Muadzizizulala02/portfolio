import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";
import { Carousel } from "./carousel";
import { PROJECT_IMAGE } from "./fit-screen";

type Screenshot = { media: Media; caption: string };

export function ScreenshotGallery({
  screenshots,
  title,
}: {
  screenshots: readonly Screenshot[];
  title: string;
}) {
  if (screenshots.length === 0) return null;
  return (
    <Carousel label="Screenshots">
      {screenshots.map(({ media, caption }, index) => (
        <figure key={media.id} className="flex flex-col gap-2">
          <MediaImage
            media={media}
            sizes="(min-width: 1024px) 50vw, 100vw"
            alt={media.alt || caption || `${title} screenshot ${index + 1}`}
            className={PROJECT_IMAGE}
          />
          {caption ? <figcaption className="text-sm text-muted">{caption}</figcaption> : null}
        </figure>
      ))}
    </Carousel>
  );
}
