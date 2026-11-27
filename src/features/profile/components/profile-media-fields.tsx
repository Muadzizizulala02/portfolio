"use client";

import { useState } from "react";
import type { FieldErrors } from "@/lib/action-result";
import type { Media } from "@/features/media/schema";
import { MediaField } from "@/components/admin/media-field";

type ProfileMediaFieldsProps = {
  avatar: Media | null;
  resume: Media | null;
  avatarAlt: string;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
};

export function ProfileMediaFields({
  avatar,
  resume,
  avatarAlt,
  publicBaseUrl,
  errors,
  onEdit,
}: ProfileMediaFieldsProps) {
  const [avatarMedia, setAvatarMedia] = useState(avatar);
  const [resumeMedia, setResumeMedia] = useState(resume);

  return (
    <>
      <MediaField
        name="avatarMediaId"
        kind="image"
        noun="avatar"
        media={avatarMedia}
        onChange={(media) => {
          setAvatarMedia(media);
          onEdit();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.avatarMediaId}
        alt={avatarAlt}
      />
      <MediaField
        name="resumeMediaId"
        kind="file"
        noun="résumé"
        media={resumeMedia}
        onChange={(media) => {
          setResumeMedia(media);
          onEdit();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.resumeMediaId}
      />
    </>
  );
}
