"use client";

import { useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { MediaField } from "@/components/admin/media-field";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import type { Media } from "@/features/media/schema";
import { formText } from "@/lib/form-text";
import { createCertificate } from "../actions";
import { MAX_CERTIFICATE_TITLE_LENGTH, type CertificateInput } from "../schema";

type CertificateFormProps = { publicBaseUrl: string; onSaved: () => void };

const FIELD_LABELS = { title: "Title", mediaId: "Certificate PDF" };

const saveCertificate = (input: CertificateInput) => createCertificate(input);

export function CertificateForm({ publicBaseUrl, onSaved }: CertificateFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(saveCertificate);
  const [file, setFile] = useState<Media | null>(null);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    submit({ title: formText(data, "title"), mediaId: formText(data, "mediaId") });
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <FormField name="title" label="Title" errors={errors.title}>
        {(control) => (
          <input
            {...control}
            maxLength={MAX_CERTIFICATE_TITLE_LENGTH}
            required
            className="rounded border p-2"
          />
        )}
      </FormField>
      <MediaField
        name="mediaId"
        kind="file"
        noun="certificate PDF"
        media={file}
        onChange={(next) => {
          setFile(next);
          markEdited();
        }}
        publicBaseUrl={publicBaseUrl}
        errors={errors.mediaId}
      />
      <FormActions submitLabel="Add certificate" pending={pending} />
    </form>
  );
}
