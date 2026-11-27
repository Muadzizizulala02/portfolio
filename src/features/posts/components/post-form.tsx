"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { useTrackUnsaved } from "@/components/admin/unsaved-changes";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import type { FieldErrors } from "@/lib/action-result";
import { updatePost } from "../actions";
import { formDataToPostInput } from "../form-data";
import type { PostEdit, PostInput } from "../schema";
import { BodyField, CoverField, IdentityFields, PublishDateField } from "./post-fields";

type PostFormProps = { edit: PostEdit; publicBaseUrl: string };

type PostSubmission = PostInput & { id: string };

const NO_ERRORS: FieldErrors = {};

const FIELD_LABELS = {
  title: "Title",
  slug: "Slug",
  excerpt: "Excerpt",
  coverMediaId: "Cover",
  publishedAt: "Publish date",
  body: "Body",
};

const savePost = (input: PostSubmission) => updatePost(input);

export function PostForm({ edit, publicBaseUrl }: PostFormProps) {
  const { post, cover } = edit;
  const action = useActionSubmit(savePost);
  const { state, pending, submit, saved } = action;
  const markEdited = useTrackUnsaved(action);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? NO_ERRORS;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit({ ...formDataToPostInput(new FormData(event.currentTarget)), id: post.id });
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-3xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <IdentityFields post={post} errors={errors} />
      <CoverField
        cover={cover}
        title={post.title}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <PublishDateField post={post} errors={errors} />
      <BodyField post={post} errors={errors} />
      <p role="status">{saved ? "Post saved." : ""}</p>
      <FormActions submitLabel="Save post" pending={pending} />
    </form>
  );
}
