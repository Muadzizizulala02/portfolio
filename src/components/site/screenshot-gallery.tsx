import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";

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
    <ul className="grid max-w-5xl gap-6">
      {screenshots.map(({ media, caption }, index) => (
        <li key={media.id}>
          <figure className="flex flex-col gap-2">
            <span className="block aspect-video overflow-hidden rounded-lg border bg-surface">
              <MediaImage
                media={media}
                sizes="(min-width: 1104px) 1024px, 100vw"
                alt={media.alt || caption || `${title} screenshot ${index + 1}`}
                className="size-full object-cover"
              />
            </span>
            {caption ? <figcaption className="text-sm text-muted">{caption}</figcaption> : null}
          </figure>
        </li>
      ))}
    </ul>
  );
}
