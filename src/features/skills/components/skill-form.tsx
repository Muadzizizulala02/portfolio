"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { IconFields } from "@/components/admin/icon-fields";
import { FormActions } from "@/components/admin/form-actions";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import type { Media } from "@/features/media/schema";
import { createSkill, updateSkill } from "../actions";
import { formDataToSkillInput } from "../form-data";
import type { Skill, SkillCategory, SkillInput } from "../schema";
import { SkillFields } from "./skill-fields";

type SkillFormProps = {
  categories: readonly SkillCategory[];
  defaultCategoryId: string;
  skill?: Skill;
  iconMedia: Media | null;
  publicBaseUrl: string;
  onSaved?: () => void;
  onCancel?: () => void;
};

type SkillSubmission = SkillInput & { id?: string };

const FIELD_LABELS = {
  name: "Name",
  categoryId: "Category",
  note: "Note",
  url: "Link",
  iconSlug: "Icon",
  iconMediaId: "Icon image",
};

const saveSkill = (input: SkillSubmission) => (input.id ? updateSkill(input) : createSkill(input));

export function SkillForm({
  categories,
  defaultCategoryId,
  skill,
  iconMedia,
  publicBaseUrl,
  onSaved,
  onCancel,
}: SkillFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(saveSkill);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit({ ...formDataToSkillInput(new FormData(event.currentTarget)), id: skill?.id });
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <SkillFields
        skill={skill}
        categories={categories}
        defaultCategoryId={defaultCategoryId}
        errors={errors}
      />
      <IconFields
        alt="Skill icon"
        initialSlug={skill?.iconSlug ?? ""}
        initialMedia={iconMedia}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <FormActions
        submitLabel={skill ? "Save skill" : "Add skill"}
        pending={pending}
        onCancel={onCancel}
      />
    </form>
  );
}
