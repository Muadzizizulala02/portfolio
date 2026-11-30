import { z } from "zod";
import type { Media } from "@/features/media/schema";

export type Certificate = {
  id: string;
  title: string;
  media: Media;
  iconSlug: string | null;
  iconMedia: Media | null;
};

export const MAX_CERTIFICATE_TITLE_LENGTH = 100;

const certificateShape = {
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(
      MAX_CERTIFICATE_TITLE_LENGTH,
      `Title is limited to ${MAX_CERTIFICATE_TITLE_LENGTH} characters`,
    ),
  mediaId: z.uuid("Upload the certificate PDF"),
  iconSlug: z
    .string()
    .trim()
    .nullish()
    .transform((value) => value || null),
  iconMediaId: z
    .uuid("Invalid media id")
    .nullish()
    .transform((value) => value ?? null),
};

type LogoFields = { iconSlug: string | null; iconMediaId: string | null };

const hasSingleLogo = ({ iconSlug, iconMediaId }: LogoFields) => !(iconSlug && iconMediaId);
const singleLogoIssue = {
  message: "Use either a logo from the search or an uploaded image, not both",
  path: ["iconMediaId"],
};

export const certificateInputSchema = z
  .object(certificateShape)
  .refine(hasSingleLogo, singleLogoIssue);
export const certificateUpdateSchema = z
  .object({ ...certificateShape, id: z.uuid("Invalid certificate id") })
  .refine(hasSingleLogo, singleLogoIssue);

export type CertificateInput = z.input<typeof certificateInputSchema>;
export type ParsedCertificateInput = z.output<typeof certificateInputSchema>;

export const certificateIdSchema = z.uuid("Invalid certificate id");
