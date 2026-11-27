"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import type { Media } from "@/features/media/schema";
import { createExperience, updateExperience } from "../actions";
import { formDataToExperienceInput } from "../form-data";
import type { Experience, ExperienceInput } from "../schema";
import { CompanyFields, RoleFields } from "./experience-fields";

type ExperienceFormProps = {
  experience?: Experience;
  logo: Media | null;
  publicBaseUrl: string;
  onSaved?: () => void;
  onCancel?: () => void;
};

type ExperienceSubmission = ExperienceInput & { id?: string };

const FIELD_LABELS = {
  company: "Company",
  companyUrl: "Company link",
  logoMediaId: "Logo",
  role: "Role",
  startDate: "Start date",
  endDate: "End date",
  description: "Description",
};

const saveExperience = (input: ExperienceSubmission) =>
  input.id ? updateExperience(input) : createExperience(input);

export function ExperienceForm({
  experience,
  logo,
  publicBaseUrl,
  onSaved,
  onCancel,
}: ExperienceFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(saveExperience);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit({ ...formDataToExperienceInput(new FormData(event.currentTarget)), id: experience?.id });
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-2xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <CompanyFields
        experience={experience}
        errors={errors}
        logo={logo}
        publicBaseUrl={publicBaseUrl}
        onEdit={markEdited}
      />
      <RoleFields experience={experience} errors={errors} />
      <FormActions
        submitLabel={experience ? "Save experience" : "Add experience"}
        pending={pending}
        onCancel={onCancel}
      />
    </form>
  );
}
