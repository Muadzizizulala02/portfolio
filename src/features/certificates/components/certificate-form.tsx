"use client";

import { useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { IconFields } from "@/components/admin/icon-fields";
import { MediaField } from "@/components/admin/media-field";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import type { Media } from "@/features/media/schema";
import { formText } from "@/lib/form-text";
import { createCertificate, updateCertificate } from "../actions";
import { MAX_CERTIFICATE_TITLE_LENGTH, type Certificate, type CertificateInput } from "../schema";

type CertificateFormProps = {
  certificate?: Certificate;
  publicBaseUrl: string;
  onSaved: () => void;
  onCancel?: () => void;
};

const FIELD_LABELS = {
  title: "Title",
  mediaId: "Certificate PDF",
  iconSlug: "Logo",
  iconMediaId: "Logo image",
};

type CertificateSubmission = CertificateInput & { id?: string };

const saveCertificate = (input: CertificateSubmission) =>
  input.id ? updateCertificate(input) : createCertificate(input);

function readInput(data: FormData): CertificateInput {
  return {
    title: formText(data, "title"),
    mediaId: formText(data, "mediaId"),
    iconSlug: formText(data, "iconSlug"),
    iconMediaId: formText(data, "iconMediaId") || null,
  };
}

export function CertificateForm({
  certificate,
  publicBaseUrl,
  onSaved,
  onCancel,
}: CertificateFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(saveCertificate);
  const [file, setFile] = useState<Media | null>(certificate?.media ?? null);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const input = readInput(new FormData(event.currentTarget));
    submit(certificate ? { ...input, id: certificate.id } : input);
  }

  return (
    <form
      aria-label={certificate ? `Edit ${certificate.title}` : "New certificate"}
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
            defaultValue={certificate?.title}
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
      <IconFields
        noun="logo"
        alt="Certificate logo"
        initialSlug={certificate?.iconSlug ?? ""}
        initialMedia={certificate?.iconMedia ?? null}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <FormActions
        submitLabel={certificate ? "Save certificate" : "Add certificate"}
        pending={pending}
        onCancel={onCancel}
      />
    </form>
  );
}
