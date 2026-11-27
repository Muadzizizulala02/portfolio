import { z } from "zod";

export const httpsUrlSchema = z
  .string()
  .trim()
  .refine((value) => URL.canParse(value) && new URL(value).protocol === "https:", {
    message: "Enter a valid https:// URL",
  });

export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null)
  .pipe(httpsUrlSchema.nullable());
