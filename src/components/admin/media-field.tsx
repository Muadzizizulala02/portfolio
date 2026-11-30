"use client";

import { useState } from "react";
import { MediaUpload } from "@/features/media/components/media-upload";
import { MediaVideo } from "@/features/media/components/media-video";
import { publicMediaUrl } from "@/features/media/public-url";
import type { Media, MediaKind } from "@/features/media/schema";

const PREVIEW_WIDTH = 160;

type MediaFieldProps = {
  name: string;
  kind: MediaKind;
  noun: string;
  media: Media | null;
  onChange: (media: Media | null) => void;
  publicBaseUrl: string;
  errors?: readonly string[];
  alt?: string;
};

function CurrentMedia({ media, noun, baseUrl }: { media: Media; noun: string; baseUrl: string }) {
  const url = publicMediaUrl(media, PREVIEW_WIDTH, baseUrl);
  if (media.kind === "video") return <MediaVideo src={url} title={`Current ${noun}`} />;
  if (media.kind === "file") {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        Current {noun}
      </a>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={media.alt || `Current ${noun}`} width={PREVIEW_WIDTH} className="h-auto" />
  );
}

export function MediaField({
  name,
  kind,
  noun,
  media,
  onChange,
  publicBaseUrl,
  errors = [],
  alt,
}: MediaFieldProps) {
  // A fresh upload renders its own preview, so only the pre-existing media is shown here.
  const [initial] = useState(media);
  const showCurrent = media !== null && media.id === initial?.id;

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={media?.id ?? ""} />
      {showCurrent ? <CurrentMedia media={media} noun={noun} baseUrl={publicBaseUrl} /> : null}
      {media ? (
        <button
          type="button"
          className="self-start rounded border px-2 py-1"
          onClick={() => onChange(null)}
        >
          Remove {noun}
        </button>
      ) : null}
      <MediaUpload
        kind={kind}
        publicBaseUrl={publicBaseUrl}
        onUploaded={onChange}
        label={`Upload ${noun}`}
        alt={alt}
      />
      {errors.length > 0 ? (
        <ul role="alert" className="text-sm text-danger">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
