import { z } from "zod";
import type { experiences } from "@/db/schema/experience";
import { optionalHttpsUrlSchema } from "@/lib/https-url";

export type Experience = typeof experiences.$inferSelect;

export const MAX_COMPANY_LENGTH = 100;
export const MAX_ROLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 5_000;

const requiredText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is limited to ${max} characters`);

const isoDate = (label: string) => z.iso.date(`Enter a valid ${label} (YYYY-MM-DD)`);

const experienceShape = {
  company: requiredText(MAX_COMPANY_LENGTH, "Company"),
  companyUrl: optionalHttpsUrlSchema,
  logoMediaId: z
    .uuid("Invalid media id")
    .nullish()
    .transform((value) => value ?? null),
  role: requiredText(MAX_ROLE_LENGTH, "Role"),
  startDate: isoDate("start date"),
  endDate: z
    .union([isoDate("end date"), z.literal("")])
    .nullish()
    .transform((value) => value || null),
  description: z
    .string()
    .trim()
    .max(MAX_DESCRIPTION_LENGTH, `Description is limited to ${MAX_DESCRIPTION_LENGTH} characters`),
};

type DateFields = { startDate: string; endDate: string | null };

// ISO dates sort lexicographically
const endsAfterStart = ({ startDate, endDate }: DateFields) =>
  endDate === null || endDate >= startDate;
const endsAfterStartIssue = {
  message: "End date can't be before the start date",
  path: ["endDate"],
};

export const experienceInputSchema = z
  .object(experienceShape)
  .refine(endsAfterStart, endsAfterStartIssue);
export const experienceUpdateSchema = z
  .object({ ...experienceShape, id: z.uuid("Invalid experience id") })
  .refine(endsAfterStart, endsAfterStartIssue);

export type ExperienceInput = z.input<typeof experienceInputSchema>;
export type ExperienceUpdateInput = z.input<typeof experienceUpdateSchema>;
export type ParsedExperienceInput = z.output<typeof experienceInputSchema>;

export const experienceIdSchema = z.uuid("Invalid experience id");
