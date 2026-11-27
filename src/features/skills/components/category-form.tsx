"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import { createCategory, renameCategory } from "../actions";
import { MAX_CATEGORY_NAME, type SkillCategory } from "../schema";

type CategoryFormProps = {
  category?: SkillCategory;
  onSaved?: () => void;
  onCancel?: () => void;
};

const saveCategory = (input: { id?: string; name: string }) =>
  input.id ? renameCategory(input) : createCategory(input);

export function CategoryForm({ category, onSaved, onCancel }: CategoryFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(saveCategory);
  useOnSaved(saved, onSaved);

  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    submit({ id: category?.id, name: typeof name === "string" ? name : "" });
  }

  return (
    <form onSubmit={handleSubmit} onChange={markEdited} className="flex flex-col gap-3" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={{ name: "Name" }} />
      <FormField
        name="name"
        label={category ? "Category name" : "New category name"}
        errors={errors.name}
      >
        {(control) => (
          <input
            {...control}
            defaultValue={category?.name ?? ""}
            maxLength={MAX_CATEGORY_NAME}
            required
            className="rounded border p-2"
          />
        )}
      </FormField>
      <FormActions
        submitLabel={category ? "Save category" : "Add category"}
        pending={pending}
        onCancel={onCancel}
      />
    </form>
  );
}
