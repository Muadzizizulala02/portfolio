"use client";

import { useState } from "react";
import { FormField } from "@/components/admin/form-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { MediaField } from "@/components/admin/media-field";
import type { Media } from "@/features/media/schema";
import type { FieldErrors } from "@/lib/action-result";
import { toDateInputValue } from "@/lib/date";
import { MAX_BODY_LENGTH, MAX_EXCERPT_LENGTH, MAX_TITLE_LENGTH, type Post } from "../schema";

type FieldsProps = { post: Post; errors: FieldErrors };

const inputClass = "rounded border p-2";

export function IdentityFields({ post, errors }: FieldsProps) {
  return (
    <>
      <FormField name="title" label="Title" errors={errors.title}>
        {(control) => (
          <input
            {...control}
            defaultValue={post.title}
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
        hint="Used in the post URL. Leave blank to use the title."
      >
        {(control) => <input {...control} defaultValue={post.slug} className={inputClass} />}
      </FormField>
      <FormField
        name="excerpt"
        label="Excerpt"
        errors={errors.excerpt}
        hint={`Shown on the blog list and in link previews. Up to ${MAX_EXCERPT_LENGTH} characters.`}
      >
        {(control) => (
          <textarea
            {...control}
            defaultValue={post.excerpt}
            maxLength={MAX_EXCERPT_LENGTH}
            rows={3}
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}

type CoverFieldProps = {
  cover: Media | null;
  title: string;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
};

export function CoverField({ cover, title, publicBaseUrl, errors, onEdit }: CoverFieldProps) {
  const [media, setMedia] = useState(cover);

  return (
    <fieldset className="flex flex-col gap-2 rounded border p-3">
      <legend className="px-1 font-medium">Cover</legend>
      <MediaField
        name="coverMediaId"
        kind="image"
        noun="cover"
        media={media}
        onChange={(next) => {
          setMedia(next);
          onEdit();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.coverMediaId}
        alt={`${title} cover`}
      />
    </fieldset>
  );
}

export function PublishDateField({ post, errors }: FieldsProps) {
  const { publishedAt } = post;
  if (!publishedAt) return null;
  return (
    <FormField
      name="publishedAt"
      label="Publish date"
      errors={errors.publishedAt}
      hint="The day shown on the post and used to order the blog."
    >
      {(control) => (
        <input
          {...control}
          type="date"
          defaultValue={toDateInputValue(publishedAt)}
          className={inputClass}
        />
      )}
    </FormField>
  );
}

export function BodyField({ post, errors }: FieldsProps) {
  return (
    <FormField name="body" label="Body" errors={errors.body} hint="Markdown supported">
      {(control) => (
        <MarkdownEditor
          {...control}
          defaultValue={post.body}
          maxLength={MAX_BODY_LENGTH}
          rows={20}
        />
      )}
    </FormField>
  );
}
