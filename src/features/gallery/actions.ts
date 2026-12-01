"use server";

import { findMedia } from "@/features/media/repository";
import { findMediaRefError } from "@/features/media/refs";
import { mediaPrefix } from "@/features/media/schema";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { toDateInputValue } from "@/lib/date";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import { getStorage } from "@/lib/storage";
import { findLinkThumbnail } from "./link-thumbnail";
import * as repo from "./repository";
import {
  galleryIdSchema,
  galleryLinkSchema,
  galleryUpdateSchema,
  galleryUploadSchema,
  type GalleryItem,
} from "./schema";

const UPLOAD_NOT_FOUND = "The selected upload was not found. Upload it again.";
const ITEM_NOT_FOUND = "Gallery Item not found";
const DELETE_FAILED = "Could not delete the files. Please try again.";

type Saved = ActionResult<{ id: string }>;

async function save(write: () => Promise<{ id: string } | null>): Promise<Saved> {
  const saved = await write();
  if (!saved) return fail(ITEM_NOT_FOUND);
  revalidateSite();
  return ok({ id: saved.id });
}

async function findUploadError(
  mediaId: string,
  thumbnailMediaId: string | null,
): Promise<string | null> {
  const file = await findMedia(mediaId);
  if (!file?.finalizedAt || file.kind === "file") return UPLOAD_NOT_FOUND;
  return findMediaRefError(thumbnailMediaId, "image", "thumbnail");
}

export async function addGalleryUpload(input: unknown): Promise<Saved> {
  await requireOwner();
  const parsed = galleryUploadSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { mediaId, thumbnailMediaId, date = toDateInputValue(new Date()) } = parsed.data;
  try {
    const error = await findUploadError(mediaId, thumbnailMediaId);
    if (error) return fail(error);
    return await save(() => repo.insertGalleryItem({ mediaId, thumbnailMediaId, date }));
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function addGalleryLink(input: unknown): Promise<Saved> {
  await requireOwner();
  const parsed = galleryLinkSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { url: videoUrl, caption, date = toDateInputValue(new Date()) } = parsed.data;
  try {
    const thumbnailUrl = await findLinkThumbnail(videoUrl);
    return await save(() => repo.insertGalleryItem({ videoUrl, thumbnailUrl, caption, date }));
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function editGalleryItem(input: unknown): Promise<Saved> {
  await requireOwner();
  const parsed = galleryUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  try {
    return await save(() => repo.updateGalleryItem(id, values));
  } catch {
    return fail(GENERIC_ERROR);
  }
}

function mediaIdsOf(item: GalleryItem): string[] {
  if (item.source === "link") return [];
  return [item.media.id, ...(item.thumbnail ? [item.thumbnail.id] : [])];
}

// Files go before rows: if storage fails, the item is still there to delete again.
async function deleteFiles(mediaIds: readonly string[]): Promise<boolean> {
  try {
    for (const id of mediaIds) await getStorage().deletePrefix(mediaPrefix(id));
    return true;
  } catch {
    return false;
  }
}

export async function removeGalleryItem(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = galleryIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const item = await repo.findGalleryItem(parsed.data);
    if (!item) return fail(ITEM_NOT_FOUND);
    const mediaIds = mediaIdsOf(item);
    if (!(await deleteFiles(mediaIds))) return fail(DELETE_FAILED);
    await repo.deleteGalleryItem(item.id, mediaIds);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
