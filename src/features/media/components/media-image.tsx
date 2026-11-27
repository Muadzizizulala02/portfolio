import { mediaUrl } from "../url";
import type { Media } from "../schema";

type MediaImageProps = {
  media: Media;
  sizes: string;
  alt?: string;
  className?: string;
};

export function MediaImage({ media, sizes, alt, className }: MediaImageProps) {
  if (media.kind !== "image") return null;

  const srcSet = media.variantWidths
    .toSorted((a, b) => a - b)
    .map((width) => `${mediaUrl(media, width)} ${width}w`)
    .join(", ");

  return (
    // Plain <img>: next/image optimization is disabled (no Vercel Image Optimization), variants are pre-generated.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={mediaUrl(media)}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      alt={alt ?? media.alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}
