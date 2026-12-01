"use client";

import { useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import { toLocalDateValue } from "@/lib/date";
import { addGalleryLink } from "../actions";

type GalleryLinkFormProps = { albumId: string | null; onSaved: () => void };

export function GalleryLinkForm({ albumId, onSaved }: GalleryLinkFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(addGalleryLink);
  const [url, setUrl] = useState("");
  useOnSaved(saved, () => {
    setUrl("");
    onSaved();
  });
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    submit({ url, albumId, date: toLocalDateValue(new Date()) });
  }

  return (
    <form
      aria-label="New video link"
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={{ url: "Video link" }} />
      <FormField name="url" label="Video link" errors={errors.url} hint="YouTube, Vimeo or Loom">
        {(control) => (
          <input
            {...control}
            type="url"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              markEdited();
            }}
            className="rounded border p-2"
          />
        )}
      </FormField>
      <FormActions submitLabel="Add video" pending={pending} />
    </form>
  );
}
