"use client";

import { FormField } from "@/components/admin/form-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import type { FieldErrors } from "@/lib/action-result";
import type { ProfileFormValues } from "../schema";

export const FIELD_LABELS = {
  name: "Name",
  headline: "Headline",
  bio: "Bio",
  currentFocus: "Current focus",
  contactEmail: "Contact email",
  avatarMediaId: "Avatar",
  resumeMediaId: "Résumé",
} as const;

const inputClass = "rounded border p-2";

type ProfileTextFieldsProps = { initial: ProfileFormValues; errors: FieldErrors };

export function ProfileTextFields({ initial, errors }: ProfileTextFieldsProps) {
  return (
    <>
      <FormField name="name" label={FIELD_LABELS.name} errors={errors.name}>
        {(control) => (
          <input
            {...control}
            defaultValue={initial.name}
            maxLength={100}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <FormField name="headline" label={FIELD_LABELS.headline} errors={errors.headline}>
        {(control) => (
          <input
            {...control}
            defaultValue={initial.headline}
            maxLength={160}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <FormField name="bio" label={FIELD_LABELS.bio} errors={errors.bio} hint="Markdown supported">
        {(control) => <MarkdownEditor {...control} defaultValue={initial.bio} maxLength={10_000} />}
      </FormField>
      <FormField name="currentFocus" label={FIELD_LABELS.currentFocus} errors={errors.currentFocus}>
        {(control) => (
          <MarkdownEditor
            {...control}
            defaultValue={initial.currentFocus}
            maxLength={2_000}
            rows={4}
          />
        )}
      </FormField>
      <FormField name="contactEmail" label={FIELD_LABELS.contactEmail} errors={errors.contactEmail}>
        {(control) => (
          <input
            {...control}
            type="email"
            defaultValue={initial.contactEmail}
            required
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}
