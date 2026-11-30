"use client";

import { useState } from "react";
import { IconPicker } from "@/components/admin/icon-picker";
import { MediaField } from "@/components/admin/media-field";
import { searchIconsAction } from "@/components/admin/search-icons";
import type { Media } from "@/features/media/schema";
import type { FieldErrors } from "@/lib/action-result";

type IconFieldsProps = {
  initialSlug: string;
  initialMedia: Media | null;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
  noun?: "icon" | "logo";
  alt: string;
};

function FieldErrorList({ messages }: { messages?: readonly string[] }) {
  if (!messages?.length) return null;
  return (
    <ul role="alert" className="text-sm text-danger">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

// Choosing one kind of icon clears the other, so the Owner never submits both.
function useExclusiveIcon(initialSlug: string, initialMedia: Media | null, onEdit: () => void) {
  const [slug, setSlug] = useState(initialSlug);
  const [media, setMedia] = useState(initialMedia);

  return {
    slug,
    media,
    chooseSlug(next: string): void {
      setSlug(next);
      setMedia(null);
      onEdit();
    },
    chooseMedia(next: Media | null): void {
      setMedia(next);
      if (next) setSlug("");
      onEdit();
    },
  };
}

export function IconFields({
  initialSlug,
  initialMedia,
  publicBaseUrl,
  errors,
  onEdit,
  noun = "icon",
  alt,
}: IconFieldsProps) {
  const { slug, media, chooseSlug, chooseMedia } = useExclusiveIcon(
    initialSlug,
    initialMedia,
    onEdit,
  );

  return (
    <fieldset className="flex flex-col gap-3 rounded border p-3">
      <legend className="px-1 font-medium capitalize">{noun}</legend>
      <IconPicker
        name="iconSlug"
        value={slug}
        onChange={chooseSlug}
        search={searchIconsAction}
        label={`Search ${noun}s`}
        emptyText={`No ${noun} chosen`}
      />
      {slug ? (
        <button
          type="button"
          className="self-start rounded border px-2 py-1"
          onClick={() => chooseSlug("")}
        >
          Remove {noun}
        </button>
      ) : null}
      <FieldErrorList messages={errors.iconSlug} />
      <p className="text-sm text-muted">Or upload an image to use instead.</p>
      <MediaField
        name="iconMediaId"
        kind="image"
        noun={noun}
        media={media}
        onChange={chooseMedia}
        publicBaseUrl={publicBaseUrl}
        errors={errors.iconMediaId}
        alt={alt}
      />
    </fieldset>
  );
}
