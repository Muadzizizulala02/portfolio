import type { SkillInput } from "./schema";

function text(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export function formDataToSkillInput(data: FormData): SkillInput {
  return {
    categoryId: text(data, "categoryId"),
    name: text(data, "name"),
    note: text(data, "note"),
    url: text(data, "url"),
    iconSlug: text(data, "iconSlug"),
    iconMediaId: text(data, "iconMediaId") || null,
  };
}
