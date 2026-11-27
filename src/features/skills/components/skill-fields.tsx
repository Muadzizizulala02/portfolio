"use client";

import { FormField } from "@/components/admin/form-field";
import type { FieldErrors } from "@/lib/action-result";
import { MAX_SKILL_NAME, MAX_SKILL_NOTE, type Skill, type SkillCategory } from "../schema";

type SkillFieldsProps = {
  skill?: Skill;
  categories: readonly SkillCategory[];
  defaultCategoryId: string;
  errors: FieldErrors;
};

const inputClass = "rounded border p-2";

export function SkillFields({ skill, categories, defaultCategoryId, errors }: SkillFieldsProps) {
  return (
    <>
      <FormField name="name" label="Skill name" errors={errors.name}>
        {(control) => (
          <input
            {...control}
            defaultValue={skill?.name ?? ""}
            maxLength={MAX_SKILL_NAME}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <FormField name="categoryId" label="Category" errors={errors.categoryId}>
        {(control) => (
          <select
            {...control}
            defaultValue={skill?.categoryId ?? defaultCategoryId}
            className={inputClass}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField name="note" label="Note" errors={errors.note} hint="One short line, optional">
        {(control) => (
          <input
            {...control}
            defaultValue={skill?.note ?? ""}
            maxLength={MAX_SKILL_NOTE}
            className={inputClass}
          />
        )}
      </FormField>
      <FormField name="url" label="Link" errors={errors.url} hint="https:// only, optional">
        {(control) => (
          <input {...control} type="url" defaultValue={skill?.url ?? ""} className={inputClass} />
        )}
      </FormField>
    </>
  );
}
