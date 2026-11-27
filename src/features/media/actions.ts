"use server";

import { randomUUID } from "node:crypto";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { getStorage } from "@/lib/storage";
import type { ObjectStorage } from "@/lib/storage/types";
import { ProcessingError, processOriginal } from "./finalize";
import { completeMedia, deleteMedia, findMedia, insertPendingMedia } from "./repository";
import {
  finalizeInputSchema,
  mediaPrefix,
  originalKey,
  uploadRequestSchema,
  type Media,
  type UploadRequest,
} from "./schema";

const GENERIC_ERROR = "Something went wrong. Please try again.";

async function discardUpload(mediaId: string, storage: ObjectStorage): Promise<void> {
  try {
    await storage.deletePrefix(mediaPrefix(mediaId));
  } finally {
    await deleteMedia(mediaId);
  }
}

export async function requestUpload(
  input: UploadRequest,
): Promise<ActionResult<{ mediaId: string; uploadUrl: string }>> {
  await requireOwner();
  const parsed = uploadRequestSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const { kind, contentType, bytes } = parsed.data;
  const mediaId = randomUUID();
  const key = originalKey(mediaId);
  await insertPendingMedia({ id: mediaId, kind, contentType, bytes, key, variantWidths: [] });
  try {
    const uploadUrl = await getStorage().createUploadUrl(key, contentType, bytes);
    return ok({ mediaId, uploadUrl });
  } catch {
    await deleteMedia(mediaId);
    return fail("Could not prepare the upload. Please try again.");
  }
}

// Only images record a width once processed, so a finalized file cannot be told apart from a pending one.
function isFinalizedImage(media: Media): boolean {
  return media.kind === "image" && media.width !== null;
}

export async function finalizeUpload(mediaId: string, alt?: string): Promise<ActionResult<Media>> {
  await requireOwner();
  const parsed = finalizeInputSchema.safeParse({ mediaId, alt });
  if (!parsed.success) return failFromZod(parsed.error);

  const pending = await findMedia(parsed.data.mediaId);
  if (!pending) return fail("Media not found");
  if (isFinalizedImage(pending)) return fail("This upload was already finalized");

  const storage = getStorage();
  try {
    const processed = await processOriginal(pending, storage);
    return ok(await completeMedia(pending.id, { ...processed, alt: parsed.data.alt ?? "" }));
  } catch (error) {
    // Cleanup is best effort: the caller needs the processing error, not a secondary cleanup failure.
    await discardUpload(pending.id, storage).catch(() => undefined);
    return fail(error instanceof ProcessingError ? error.message : GENERIC_ERROR);
  }
}
