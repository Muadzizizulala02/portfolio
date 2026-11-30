"use client";

import { useState } from "react";
import { FormField } from "@/components/admin/form-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { MediaField } from "@/components/admin/media-field";
import { MAX_VIDEO_BYTES, type Media } from "@/features/media/schema";
import type { FieldErrors } from "@/lib/action-result";
import { MAX_BODY_LENGTH, MAX_TAGLINE_LENGTH, MAX_TITLE_LENGTH, type Project } from "../schema";

type FieldsProps = { project: Project; errors: FieldErrors };

const inputClass = "rounded border p-2";

export function IdentityFields({ project, errors }: FieldsProps) {
  return (
    <>
      <FormField name="title" label="Title" errors={errors.title}>
        {(control) => (
          <input
            {...control}
            defaultValue={project.title}
            maxLength={MAX_TITLE_LENGTH}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <FormField
        name="slug"
        label="Slug"
        errors={errors.slug}
        hint="Used in the project URL. Leave blank to use the title."
      >
        {(control) => <input {...control} defaultValue={project.slug} className={inputClass} />}
      </FormField>
      <FormField name="tagline" label="Tagline" errors={errors.tagline}>
        {(control) => (
          <input
            {...control}
            defaultValue={project.tagline}
            maxLength={MAX_TAGLINE_LENGTH}
            required
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}

export function LinkFields({ project, errors }: FieldsProps) {
  return (
    <>
      <FormField
        name="githubRepo"
        label="GitHub repository"
        errors={errors.githubRepo}
        hint="owner/name or a github.com link, optional"
      >
        {(control) => (
          <input {...control} defaultValue={project.githubRepo ?? ""} className={inputClass} />
        )}
      </FormField>
      <FormField
        name="liveUrl"
        label="Live site"
        errors={errors.liveUrl}
        hint="https:// only, optional"
      >
        {(control) => (
          <input
            {...control}
            type="url"
            defaultValue={project.liveUrl ?? ""}
            className={inputClass}
          />
        )}
      </FormField>
      <FormField
        name="demoVideoUrl"
        label="Demo video link"
        errors={errors.demoVideoUrl}
        hint="A YouTube, Vimeo or Loom link, optional. An uploaded demo video is shown instead."
      >
        {(control) => (
          <input
            {...control}
            type="url"
            defaultValue={project.demoVideoUrl ?? ""}
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}

type ThumbnailFieldProps = {
  thumbnail: Media | null;
  title: string;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
};

export function ThumbnailField({
  thumbnail,
  title,
  publicBaseUrl,
  errors,
  onEdit,
}: ThumbnailFieldProps) {
  const [media, setMedia] = useState(thumbnail);

  return (
    <fieldset className="flex flex-col gap-2 rounded border p-3">
      <legend className="px-1 font-medium">Thumbnail</legend>
      <MediaField
        name="thumbnailMediaId"
        kind="image"
        noun="thumbnail"
        media={media}
        onChange={(next) => {
          setMedia(next);
          onEdit();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.thumbnailMediaId}
        alt={`${title} thumbnail`}
      />
    </fieldset>
  );
}

type DemoVideoFieldProps = {
  demoVideo: Media | null;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
};

export function DemoVideoField({ demoVideo, publicBaseUrl, errors, onEdit }: DemoVideoFieldProps) {
  const [media, setMedia] = useState(demoVideo);

  return (
    <fieldset className="flex flex-col gap-2 rounded border p-3">
      <legend className="px-1 font-medium">Demo video file</legend>
      <p className="text-sm text-muted">
        MP4, up to {MAX_VIDEO_BYTES / 1024 / 1024} MB, optional. Wait for the upload to finish
        before saving.
      </p>
      <MediaField
        name="demoVideoMediaId"
        kind="video"
        noun="demo video"
        media={media}
        onChange={(next) => {
          setMedia(next);
          onEdit();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.demoVideoMediaId}
      />
    </fieldset>
  );
}

export function BodyFields({ project, errors }: FieldsProps) {
  return (
    <>
      <FormField
        name="body"
        label="Write-up"
        errors={errors.body}
        hint="Markdown supported, optional"
      >
        {(control) => (
          <MarkdownEditor
            {...control}
            defaultValue={project.body ?? ""}
            maxLength={MAX_BODY_LENGTH}
            rows={12}
          />
        )}
      </FormField>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="featured" defaultChecked={project.featured} />
        Featured on the home page
      </label>
    </>
  );
}
