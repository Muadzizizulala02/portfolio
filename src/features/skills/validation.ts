import "server-only";
import type { FieldErrors } from "@/lib/action-result";
import { findMediaRefError } from "@/features/media/refs";
import { iconSvgPath } from "@/lib/icons";
import { findCategory } from "./repository";
import type { ParsedSkillInput } from "./schema";

export async function findSkillFieldErrors(input: ParsedSkillInput): Promise<FieldErrors> {
  const [category, mediaError] = await Promise.all([
    findCategory(input.categoryId),
    findMediaRefError(input.iconMediaId, "image", "icon"),
  ]);
  const errors: FieldErrors = {};
  if (!category) errors.categoryId = ["Choose a category"];
  if (input.iconSlug && iconSvgPath(input.iconSlug) === null) {
    errors.iconSlug = ["Choose an icon from the icon search"];
  }
  if (mediaError) errors.iconMediaId = [mediaError];
  return errors;
}
