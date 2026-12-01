"use client";

import { useState } from "react";
import type { GalleryImage } from "../view";

type GalleryThumbnailProps = {
  image: GalleryImage | null;
  alt: string;
  sizes: string;
  className?: string;
  // Pulses behind the photo while it downloads. The parent must be positioned.
  placeholder?: boolean;
};

export function GalleryThumbnail(props: GalleryThumbnailProps) {
  const { image, alt, sizes, className = "", placeholder = false } = props;
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!image || failedSrc === image.src) {
    return <span role="img" aria-label={alt} className={`block bg-border ${className}`} />;
  }

  // A server-rendered image can finish, or fail, before React listens for it.
  function checkSettled(element: HTMLImageElement | null): void {
    if (!element?.complete) return;
    if (element.naturalWidth > 0) setLoadedSrc(element.getAttribute("src"));
    // Reassigning the source fires the missed error again.
    else element.setAttribute("src", element.getAttribute("src") ?? "");
  }

  return (
    <>
      {placeholder && loadedSrc !== image.src ? (
        <span
          data-photo-placeholder
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-border"
        />
      ) : null}
      {/* Plain <img>: variants are pre-generated and next/image optimization is disabled. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={checkSettled}
        src={image.src}
        srcSet={image.srcSet}
        sizes={image.srcSet ? sizes : undefined}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoadedSrc(image.src)}
        onError={() => setFailedSrc(image.src)}
        // Positioned, so the photo paints over the placeholder.
        className={`relative object-cover ${className}`}
      />
    </>
  );
}
