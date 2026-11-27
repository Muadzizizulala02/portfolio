import { z } from "zod";
import type { profile, socialLinks } from "@/db/schema/profile";

export type Profile = typeof profile.$inferSelect;
export type SocialLink = typeof socialLinks.$inferSelect;

export const MAX_SOCIAL_LINKS = 20;
const MAX_SEARCH_QUERY = 50;

const mediaIdSchema = z
  .uuid("Invalid media id")
  .nullish()
  .transform((value) => value ?? null);

export const profileInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is limited to 100 characters"),
  headline: z
    .string()
    .trim()
    .min(1, "Headline is required")
    .max(160, "Headline is limited to 160 characters"),
  bio: z
    .string()
    .trim()
    .min(1, "Bio is required")
    .max(10_000, "Bio is limited to 10,000 characters"),
  currentFocus: z.string().trim().max(2_000, "Current focus is limited to 2,000 characters"),
  contactEmail: z.email("Enter a valid email address"),
  avatarMediaId: mediaIdSchema,
  resumeMediaId: mediaIdSchema,
});

export type ProfileInput = z.input<typeof profileInputSchema>;
export type ParsedProfileInput = z.output<typeof profileInputSchema>;

export type ProfileFormValues = Pick<
  Profile,
  "name" | "headline" | "bio" | "currentFocus" | "contactEmail"
>;

export const EMPTY_PROFILE_VALUES: ProfileFormValues = {
  name: "",
  headline: "",
  bio: "",
  currentFocus: "",
  contactEmail: "",
};

const httpsUrlSchema = z
  .string()
  .trim()
  .refine((value) => URL.canParse(value) && new URL(value).protocol === "https:", {
    message: "Enter a valid https:// URL",
  });

export const socialLinkInputSchema = z.object({
  platform: z
    .string()
    .trim()
    .min(1, "Choose a platform")
    .max(50, "Platform is limited to 50 characters"),
  label: z.string().trim().min(1, "Label is required").max(50, "Label is limited to 50 characters"),
  url: httpsUrlSchema,
});

export type SocialLinkInput = z.input<typeof socialLinkInputSchema>;

export const socialLinksInputSchema = z
  .array(socialLinkInputSchema)
  .max(MAX_SOCIAL_LINKS, `You can add at most ${MAX_SOCIAL_LINKS} links`);

export const socialLinksPayloadSchema = z.object({ links: socialLinksInputSchema });

export const searchQuerySchema = z
  .string()
  .trim()
  .max(MAX_SEARCH_QUERY, `Search is limited to ${MAX_SEARCH_QUERY} characters`);
