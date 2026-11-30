import { z } from "zod";
import type { media } from "@/db/schema/media";

export type Media = typeof media.$inferSelect;

export const IMAGE_VARIANT_WIDTHS: readonly number[] = [320, 640, 1280, 1920];
export const ALLOWED_IMAGE_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];
export const ALLOWED_FILE_TYPES: readonly string[] = ["application/pdf"];
export const ALLOWED_VIDEO_TYPES: readonly string[] = ["video/mp4"];

const BYTES_PER_MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * BYTES_PER_MB;
export const MAX_FILE_BYTES = 10 * BYTES_PER_MB;
export const MAX_VIDEO_BYTES = 100 * BYTES_PER_MB;
export const MAX_ALT_LENGTH = 300;

export type MediaKind = Media["kind"];

type UploadRule = { label: string; types: readonly string[]; maxBytes: number };

export const UPLOAD_RULES: Record<MediaKind, UploadRule> = {
  image: { label: "image", types: ALLOWED_IMAGE_TYPES, maxBytes: MAX_IMAGE_BYTES },
  file: { label: "file", types: ALLOWED_FILE_TYPES, maxBytes: MAX_FILE_BYTES },
  video: { label: "video", types: ALLOWED_VIDEO_TYPES, maxBytes: MAX_VIDEO_BYTES },
};

export function originalKey(mediaId: string): string {
  return `media/${mediaId}/original`;
}

export function variantKey(mediaId: string, width: number): string {
  return `media/${mediaId}/${width}.webp`;
}

export function mediaPrefix(mediaId: string): string {
  return `media/${mediaId}/`;
}

export const uploadRequestSchema = z
  .object({
    kind: z.enum(["image", "file", "video"]),
    contentType: z.string(),
    bytes: z.number().int("Size must be a whole number of bytes").positive("File is empty"),
  })
  .superRefine((input, ctx) => {
    const rule = UPLOAD_RULES[input.kind];
    if (!rule.types.includes(input.contentType)) {
      ctx.addIssue({
        code: "custom",
        path: ["contentType"],
        message: `Unsupported ${rule.label} type. Allowed types: ${rule.types.join(", ")} (max ${rule.maxBytes / BYTES_PER_MB} MB)`,
      });
    }
    if (input.bytes > rule.maxBytes) {
      ctx.addIssue({
        code: "custom",
        path: ["bytes"],
        message: `The ${rule.label} is too large. The limit is ${rule.maxBytes / BYTES_PER_MB} MB`,
      });
    }
  });

export type UploadRequest = z.input<typeof uploadRequestSchema>;

export const finalizeInputSchema = z.object({
  mediaId: z.uuid("Invalid media id"),
  alt: z
    .string()
    .trim()
    .max(MAX_ALT_LENGTH, `Alt text is limited to ${MAX_ALT_LENGTH} characters`)
    .optional(),
});
