import type { z } from "zod";
import { isValidSlug, slugify } from "@/lib/slug";

export const SLUG_FORMAT_MESSAGE = "Enter a slug using a–z, 0–9 and hyphens";

export function withResolvedSlug<S extends z.ZodType<{ title: string; slug: string | null }>>(
  schema: S,
) {
  return schema
    .superRefine((value, ctx) => {
      if (!isValidSlug(value.slug ?? slugify(value.title))) {
        ctx.addIssue({ code: "custom", message: SLUG_FORMAT_MESSAGE, path: ["slug"] });
      }
    })
    .transform((value) => ({ ...value, slug: value.slug ?? slugify(value.title) }));
}
