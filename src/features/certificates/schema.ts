import { z } from "zod";
import type { Media } from "@/features/media/schema";

export type Certificate = { id: string; title: string; media: Media };

export const MAX_CERTIFICATE_TITLE_LENGTH = 100;

export const certificateInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(
      MAX_CERTIFICATE_TITLE_LENGTH,
      `Title is limited to ${MAX_CERTIFICATE_TITLE_LENGTH} characters`,
    ),
  mediaId: z.uuid("Upload the certificate PDF"),
});

export type CertificateInput = z.input<typeof certificateInputSchema>;
export type ParsedCertificateInput = z.output<typeof certificateInputSchema>;

export const certificateIdSchema = z.uuid("Invalid certificate id");
