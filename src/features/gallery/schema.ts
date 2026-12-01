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

// A dropdown sends "" for "No album".
const albumChoice = z.union([z.uuid("Invalid album id"), z.literal("")]).nullable();
const toAlbumId = (value: string | null | undefined) => value || null;
const optionalAlbum = albumChoice.optional().transform(toAlbumId);
const chosenAlbum = albumChoice.transform(toAlbumId);

const MAX_MOVED_ITEMS = 1000;

export const galleryUploadSchema = z.object({
  mediaId: z.uuid("Invalid media id"),
  thumbnailMediaId: z
    .uuid("Invalid media id")
    .nullish()
    .transform((value) => value ?? null),
  date: date.optional(),
  albumId: optionalAlbum,
});

export const galleryLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .refine((value) => toEmbedUrl(value) !== null, "Use a YouTube, Vimeo or Loom link"),
  caption: caption.default(""),
  date: date.optional(),
  albumId: optionalAlbum,
});

export const galleryIdSchema = z.uuid("Invalid Gallery Item id");

export const galleryUpdateSchema = z.object({
  id: galleryIdSchema,
  caption,
  date,
  albumId: chosenAlbum,
});

export const galleryMoveSchema = z.object({
  ids: z.array(galleryIdSchema).min(1, "Select at least one item").max(MAX_MOVED_ITEMS),
  albumId: chosenAlbum,
});
