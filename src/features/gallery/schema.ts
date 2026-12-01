import { z } from "zod";
import type { Media } from "@/features/media/schema";
import { toEmbedUrl } from "@/features/projects/video-embed";

export const MAX_CAPTION_LENGTH = 300;
export const GALLERY_PAGE_SIZE = 24;

type Common = {
  id: string;
  caption: string;
  date: string;
  createdAt: Date;
  albumId: string | null;
};

export type GalleryItem = Common &
  (
    | { source: "upload"; media: Media; thumbnail: Media | null }
    | { source: "link"; videoUrl: string; thumbnailUrl: string | null }
  );

const caption = z
  .string()
  .trim()
  .max(MAX_CAPTION_LENGTH, `Caption is limited to ${MAX_CAPTION_LENGTH} characters`);
const date = z.iso.date("Enter a valid date");

export const galleryUploadSchema = z.object({
  mediaId: z.uuid("Invalid media id"),
  thumbnailMediaId: z
    .uuid("Invalid media id")
    .nullish()
    .transform((value) => value ?? null),
  date: date.optional(),
});

export const galleryLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .refine((value) => toEmbedUrl(value) !== null, "Use a YouTube, Vimeo or Loom link"),
  caption: caption.default(""),
  date: date.optional(),
});

export const galleryIdSchema = z.uuid("Invalid Gallery Item id");

export const galleryUpdateSchema = z.object({ id: galleryIdSchema, caption, date });
