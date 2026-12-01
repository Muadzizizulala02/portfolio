"use client";

import { useState } from "react";
import type { GalleryImage } from "../view";

type GalleryThumbnailProps = {
  image: GalleryImage | null;
  alt: string;
  sizes: string;
  className?: string;
};

// A server-rendered image can fail before React listens; reassigning its source fires the error again.
function retryIfBroken(element: HTMLImageElement | null): void {
  if (element?.complete && element.naturalWidth === 0) {
    element.setAttribute("src", element.getAttribute("src") ?? "");
  }
}

export function GalleryThumbnail({ image, alt, sizes, className = "" }: GalleryThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!image || failedSrc === image.src) {
    return <span role="img" aria-label={alt} className={`block bg-border ${className}`} />;
  }
  return (
    // Plain <img>: variants are pre-generated and next/image optimization is disabled.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={retryIfBroken}
      src={image.src}
      srcSet={image.srcSet}
      sizes={image.srcSet ? sizes : undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(image.src)}
      className={`object-cover ${className}`}
    />
  );
}
