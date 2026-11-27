import { z } from "zod";
import type { skillCategories, skills } from "@/db/schema/skills";
import { optionalHttpsUrlSchema } from "@/lib/https-url";

export type SkillCategory = typeof skillCategories.$inferSelect;
export type Skill = typeof skills.$inferSelect;
export type SkillGroup = { category: SkillCategory; skills: Skill[] };

export const MAX_CATEGORY_NAME = 40;
export const MAX_SKILL_NAME = 60;
export const MAX_SKILL_NOTE = 120;

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is limited to ${max} characters`)
    .nullish()
    .transform((value) => value || null);

const optionalUuid = z
  .uuid("Invalid media id")
  .nullish()
  .transform((value) => value ?? null);

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(MAX_CATEGORY_NAME, `Name is limited to ${MAX_CATEGORY_NAME} characters`);

export const categoryInputSchema = z.object({ name: categoryNameSchema });
export const categoryRenameSchema = categoryInputSchema.extend({
  id: z.uuid("Invalid category id"),
});

const skillShape = {
  categoryId: z.uuid("Choose a category"),
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(MAX_SKILL_NAME, `Name is limited to ${MAX_SKILL_NAME} characters`),
  note: optionalText(MAX_SKILL_NOTE, "Note"),
  url: optionalHttpsUrlSchema,
  iconSlug: optionalText(60, "Icon"),
  iconMediaId: optionalUuid,
};

type IconFields = { iconSlug: string | null; iconMediaId: string | null };

const hasSingleIcon = ({ iconSlug, iconMediaId }: IconFields) => !(iconSlug && iconMediaId);
const singleIconIssue = {
  message: "Use either an icon from the search or an uploaded image, not both",
  path: ["iconMediaId"],
};

export const skillInputSchema = z.object(skillShape).refine(hasSingleIcon, singleIconIssue);
export const skillUpdateSchema = z
  .object({ ...skillShape, id: z.uuid("Invalid skill id") })
  .refine(hasSingleIcon, singleIconIssue);

export type CategoryInput = z.input<typeof categoryInputSchema>;
export type SkillInput = z.input<typeof skillInputSchema>;
export type SkillUpdateInput = z.input<typeof skillUpdateSchema>;
export type ParsedSkillInput = z.output<typeof skillInputSchema>;

export const idSchema = z.uuid("Invalid id");
export const idListSchema = z.array(z.uuid("Invalid id"));
