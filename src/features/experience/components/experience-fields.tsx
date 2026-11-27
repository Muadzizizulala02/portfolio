"use client";

import { useState } from "react";
import { FormField } from "@/components/admin/form-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { MediaField } from "@/components/admin/media-field";
import type { Media } from "@/features/media/schema";
import type { FieldErrors } from "@/lib/action-result";
import {
  MAX_COMPANY_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_ROLE_LENGTH,
  type Experience,
} from "../schema";
import { ExperienceDates } from "./experience-dates";

type FieldsProps = { experience?: Experience; errors: FieldErrors };

const inputClass = "rounded border p-2";

type LogoFieldProps = {
  company: string;
  logo: Media | null;
  publicBaseUrl: string;
  errors: FieldErrors;
  onEdit: () => void;
};

function LogoField({ company, logo, publicBaseUrl, errors, onEdit }: LogoFieldProps) {
  const [logoMedia, setLogoMedia] = useState(logo);

  return (
    <MediaField
      name="logoMediaId"
      kind="image"
      noun="logo"
      media={logoMedia}
      onChange={(next) => {
        setLogoMedia(next);
        onEdit();
      }}
      publicBaseUrl={publicBaseUrl}
      errors={errors.logoMediaId}
      alt={`${company} logo`}
    />
  );
}

type CompanyFieldsProps = FieldsProps & {
  logo: Media | null;
  publicBaseUrl: string;
  onEdit: () => void;
};

export function CompanyFields({
  experience,
  errors,
  logo,
  publicBaseUrl,
  onEdit,
}: CompanyFieldsProps) {
  return (
    <>
      <FormField name="company" label="Company" errors={errors.company}>
        {(control) => (
          <input
            {...control}
            defaultValue={experience?.company ?? ""}
            maxLength={MAX_COMPANY_LENGTH}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <FormField
        name="companyUrl"
        label="Company link"
        errors={errors.companyUrl}
        hint="https:// only, optional"
      >
        {(control) => (
          <input
            {...control}
            type="url"
            defaultValue={experience?.companyUrl ?? ""}
            className={inputClass}
          />
        )}
      </FormField>
      <LogoField
        company={experience?.company ?? "Company"}
        logo={logo}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={onEdit}
      />
    </>
  );
}

export function RoleFields({ experience, errors }: FieldsProps) {
  return (
    <>
      <FormField name="role" label="Role" errors={errors.role}>
        {(control) => (
          <input
            {...control}
            defaultValue={experience?.role ?? ""}
            maxLength={MAX_ROLE_LENGTH}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <ExperienceDates
        initialStart={experience?.startDate ?? ""}
        initialEnd={experience?.endDate ?? null}
        isNew={!experience}
        errors={errors}
      />
      <FormField
        name="description"
        label="Description"
        errors={errors.description}
        hint="Markdown supported"
      >
        {(control) => (
          <MarkdownEditor
            {...control}
            defaultValue={experience?.description ?? ""}
            maxLength={MAX_DESCRIPTION_LENGTH}
          />
        )}
      </FormField>
    </>
  );
}
