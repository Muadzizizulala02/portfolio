import { z } from "zod";

export const MAX_ALBUM_NAME_LENGTH = 50;

export type Album = { id: string; name: string; slug: string };

const name = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(MAX_ALBUM_NAME_LENGTH, `Names are limited to ${MAX_ALBUM_NAME_LENGTH} characters`);

export const albumIdSchema = z.uuid("Invalid album id");
export const albumNameSchema = z.object({ name });
export const albumRenameSchema = z.object({ id: albumIdSchema, name });
export const albumOrderSchema = z.array(albumIdSchema);
