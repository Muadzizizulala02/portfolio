"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import { formText } from "@/lib/form-text";
import { createProject } from "../actions";
import { SLUG_FORMAT_MESSAGE } from "@/lib/slug-field";
import { MAX_TITLE_LENGTH } from "../schema";

type NewProjectInput = { title: string; slug: string };

const FIELD_LABELS = { title: "Title", slug: "Slug" };

const EMPTY_SLUG_HINT = "The title has no letters or digits to build a slug from.";

// Only an empty slug can mean the title had nothing to build one from.
function slugHint(messages: readonly string[] | undefined, submittedSlug: string | undefined) {
  const formatError = messages?.includes(SLUG_FORMAT_MESSAGE) ?? false;
  return formatError && submittedSlug?.trim() === "" ? EMPTY_SLUG_HINT : undefined;
}

const create = (input: NewProjectInput) => createProject(input);

export function NewProjectForm() {
  const router = useRouter();
  const { state, submitted, pending, submit, saved } = useActionSubmit(create);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};
  const createdId = state?.success ? state.data.id : null;

  useOnSaved(saved, () => {
    if (createdId) router.push(`/admin/projects/${createdId}`);
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    submit({ title: formText(data, "title"), slug: formText(data, "slug") });
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-3" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <FormField name="title" label="Title" errors={errors.title}>
        {(control) => (
          <input
            {...control}
            maxLength={MAX_TITLE_LENGTH}
            required
            className="rounded border p-2"
          />
        )}
      </FormField>
      {errors.slug ? (
        <FormField
          name="slug"
          label="Slug"
          errors={errors.slug}
          hint={slugHint(errors.slug, submitted?.slug)}
        >
          {(control) => <input {...control} className="rounded border p-2" />}
        </FormField>
      ) : null}
      <FormActions submitLabel="Create draft" pending={pending} />
    </form>
  );
}
