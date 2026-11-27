import { formText } from "@/lib/form-text";
import type { SkillInput } from "./schema";

export function formDataToSkillInput(data: FormData): SkillInput {
  return {
    categoryId: formText(data, "categoryId"),
    name: formText(data, "name"),
    note: formText(data, "note"),
    url: formText(data, "url"),
    iconSlug: formText(data, "iconSlug"),
    iconMediaId: formText(data, "iconMediaId") || null,
  };
}
